'use strict';

const express = require('express');
const router = express.Router();

// ── Sample Log Snippets ───────────────────────────────────────────────────────

const SAMPLE_LOGS = [
  {
    id: 'log-eaddrinuse',
    name: 'Node.js EADDRINUSE',
    description: 'Node.js server fails to start because port 3000 is already in use.',
    content: `2024-11-15T09:23:41.012Z [server] Starting Express application...
2024-11-15T09:23:41.045Z [server] Loading middleware stack...
2024-11-15T09:23:41.078Z [server] Connecting to database at mongodb://localhost:27017/myapp
2024-11-15T09:23:41.234Z [database] MongoDB connection established
2024-11-15T09:23:41.256Z [server] Attempting to listen on port 3000
events.js:292
      throw er; // Unhandled 'error' event
      ^

Error: listen EADDRINUSE: address already in use :::3000
    at Server.setupListenHandle [as _setupListenHandle] (net.js:1318:16)
    at listenInCluster (net.js:1366:12)
    at Server.listen (net.js:1454:7)
    at Function.listen (/app/node_modules/express/lib/application.js:618:24)
    at Object.<anonymous> (/app/src/server.js:42:5)
    at Module._compile (internal/modules/cjs/loader.js:1063:30)
    at Module._extensions..js (internal/modules/cjs/loader.js:1092:10)
Emitted 'error' event on Server instance at:
    at emitErrorNT (net.js:1345:8)
    at processTicksAndRejections (internal/process/task_queues.js:80:21) {
  code: 'EADDRINUSE',
  errno: -98,
  syscall: 'listen',
  address: '::',
  port: 3000
}
npm ERR! code ELIFECYCLE
npm ERR! errno 1
npm ERR! myapp@1.0.0 start: \`node src/server.js\`
npm ERR! Exit status 1`,
  },
  {
    id: 'log-docker-pull',
    name: 'Docker Image Pull Failure',
    description: 'Docker cannot pull image because the manifest is not found in the registry.',
    content: `$ docker pull mycompany/backend-api:v2.3.1
v2.3.1: Pulling from mycompany/backend-api
manifest for mycompany/backend-api:v2.3.1 not found: manifest unknown: manifest unknown

$ docker-compose up -d
Creating network "myapp_default" with the default driver
Pulling api (mycompany/backend-api:v2.3.1)...
ERROR: manifest for mycompany/backend-api:v2.3.1 not found: manifest unknown: manifest unknown

$ docker pull mycompany/backend-api:latest
Using default tag: latest
Error response from daemon: pull access denied for mycompany/backend-api, repository does not exist or may require 'docker login': denied: requested access to the resource is denied

2024-11-15 10:15:23 ERROR [deploy] Failed to pull image mycompany/backend-api:v2.3.1
2024-11-15 10:15:23 ERROR [deploy] Deployment pipeline aborted at image-pull stage
2024-11-15 10:15:23 INFO  [deploy] Rollback initiated to previous version v2.3.0`,
  },
  {
    id: 'log-oomkilled',
    name: 'Kubernetes OOMKilled Pod',
    description: 'Pod is repeatedly killed by Kubernetes due to exceeding memory limits.',
    content: `$ kubectl describe pod backend-api-7d4f8b6c9-x2k4m -n production

Name:         backend-api-7d4f8b6c9-x2k4m
Namespace:    production
Priority:     0
Node:         worker-node-03/10.0.1.47
Start Time:   Fri, 15 Nov 2024 08:00:12 +0000
Labels:       app=backend-api
              pod-template-hash=7d4f8b6c9
Status:       Running
Containers:
  api:
    Container ID:   containerd://a8f3e2d1c4b5...
    Image:          mycompany/backend-api:v2.3.0
    State:          Waiting
      Reason:       CrashLoopBackOff
    Last State:     Terminated
      Reason:       OOMKilled
      Exit Code:    137
      Started:      Fri, 15 Nov 2024 10:14:02 +0000
      Finished:     Fri, 15 Nov 2024 10:17:45 +0000
    Ready:          False
    Restart Count:  7
    Limits:
      cpu:     500m
      memory:  256Mi
    Requests:
      cpu:     250m
      memory:  128Mi
Events:
  Type     Reason     Age                 From               Message
  ----     ------     ----                ----               -------
  Warning  BackOff    2m (x7 over 15m)    kubelet            Back-off restarting failed container
  Normal   Pulled     1m (x8 over 20m)    kubelet            Container image "mycompany/backend-api:v2.3.0" already present on machine
  Warning  OOMKilled  1m (x7 over 18m)    kubelet            Memory cgroup out of memory: Killed process 14523

$ kubectl top pod backend-api-7d4f8b6c9-x2k4m -n production
NAME                                CPU(cores)   MEMORY(bytes)
backend-api-7d4f8b6c9-x2k4m        245m         254Mi`,
  },
  {
    id: 'log-ssl-expired',
    name: 'SSL Certificate Expired',
    description: 'Nginx returns SSL errors because the TLS certificate has expired.',
    content: `2024/11/15 03:00:01 [emerg] 1234#1234: SSL_CTX_use_certificate("/etc/nginx/ssl/api.mycompany.com.crt") failed (SSL: error:0B080074:x509 certificate routines:X509_check_private_key:key values mismatch)
2024/11/15 03:00:01 [emerg] 1234#1234: cannot load certificate "/etc/nginx/ssl/api.mycompany.com.crt": BIO_new_file() failed (SSL: error:02001002:system library:fopen:No such file or directory)
2024/11/15 03:14:22 [error] 5678#5678: *12345 SSL_do_handshake() failed (SSL: error:14094415:SSL routines:ssl3_read_bytes:sslv3 alert certificate expired:SSL alert number 45) while SSL handshaking, client: 203.0.113.42, server: 0.0.0.0:443
2024/11/15 03:14:22 [error] 5678#5678: *12346 CERT_HAS_EXPIRED: certificate has expired, client: 198.51.100.17, server: api.mycompany.com

$ openssl s_client -connect api.mycompany.com:443 -servername api.mycompany.com 2>/dev/null | openssl x509 -noout -dates
notBefore=Nov 15 00:00:00 2023 GMT
notAfter=Nov 14 23:59:59 2024 GMT

$ certbot certificates
Certificate Name: api.mycompany.com
  Serial Number: 04a3b2c1d0e9f8
  Key Type: RSA
  Domains: api.mycompany.com
  Expiry Date: 2024-11-14 23:59:59+00:00 (EXPIRED)
  Certificate Path: /etc/letsencrypt/live/api.mycompany.com/fullchain.pem
  Private Key Path: /etc/letsencrypt/live/api.mycompany.com/privkey.pem

ERROR: Certificate has expired. Renewal required immediately.`,
  },
  {
    id: 'log-dns-failure',
    name: 'DNS Resolution Failure',
    description: 'Application cannot resolve database hostname, causing connection failures.',
    content: `2024-11-15T14:30:01.123Z [app] Initializing database connection...
2024-11-15T14:30:01.124Z [app] Connecting to postgres://db-primary.internal.mycompany.com:5432/production
2024-11-15T14:30:06.128Z [app] ERROR: getaddrinfo ENOTFOUND db-primary.internal.mycompany.com
    at GetAddrInfoReqWrap.onlookup [as oncomplete] (dns.js:71:26) {
  errno: -3008,
  code: 'ENOTFOUND',
  syscall: 'getaddrinfo',
  hostname: 'db-primary.internal.mycompany.com'
}
2024-11-15T14:30:06.129Z [app] Database connection failed, retrying in 5s (attempt 1/5)
2024-11-15T14:30:11.135Z [app] ERROR: getaddrinfo ENOTFOUND db-primary.internal.mycompany.com
2024-11-15T14:30:11.136Z [app] Database connection failed, retrying in 10s (attempt 2/5)
2024-11-15T14:30:21.142Z [app] ERROR: getaddrinfo ENOTFOUND db-primary.internal.mycompany.com
2024-11-15T14:30:21.143Z [app] Database connection failed, retrying in 20s (attempt 3/5)
2024-11-15T14:30:41.150Z [app] ERROR: connect ECONNREFUSED 127.0.0.1:5432
    at TCPConnectWrap.afterConnect [as oncomplete] (net.js:1141:16) {
  errno: -111,
  code: 'ECONNREFUSED',
  syscall: 'connect',
  address: '127.0.0.1',
  port: 5432
}
2024-11-15T14:30:41.151Z [app] FATAL: All database connection attempts exhausted. Shutting down.
2024-11-15T14:30:41.152Z [app] DNS resolution failed for db-primary.internal.mycompany.com - Name or service not known
2024-11-15T14:30:41.153Z [process] exit code 1`,
  },
  {
    id: 'log-permission-denied',
    name: 'Permission Denied (npm install)',
    description: 'npm install fails with EACCES permission denied errors.',
    content: `$ npm install
npm WARN deprecated querystring@0.2.0: The querystring API is considered Legacy.

npm ERR! code EACCES
npm ERR! syscall mkdir
npm ERR! path /usr/local/lib/node_modules/myapp
npm ERR! errno -13
npm ERR! Error: EACCES: permission denied, mkdir '/usr/local/lib/node_modules/myapp'
npm ERR!  [Error: EACCES: permission denied, mkdir '/usr/local/lib/node_modules/myapp'] {
npm ERR!   errno: -13,
npm ERR!   code: 'EACCES',
npm ERR!   syscall: 'mkdir',
npm ERR!   path: '/usr/local/lib/node_modules/myapp'
npm ERR! }
npm ERR!
npm ERR! The operation was rejected by your operating system.
npm ERR! It is likely you do not have the permissions to access this file as the current user
npm ERR!
npm ERR! If you believe this might be a permissions issue, please double-check the
npm ERR! permissions of the file and its containing directories, or try running
npm ERR! the command again as root/Administrator.

npm ERR! A complete log of this run can be found in:
npm ERR!     /home/deploy/.npm/_logs/2024-11-15T16_45_23_456Z-debug-0.log

$ ls -la /usr/local/lib/node_modules/
total 12
drwxr-xr-x  3 root root 4096 Nov 10 12:00 .
drwxr-xr-x  5 root root 4096 Nov 10 12:00 ..
drwxr-xr-x 12 root root 4096 Nov 10 12:00 npm

$ whoami
deploy`,
  },
];

// ── Sample Broken Configs ─────────────────────────────────────────────────────

const SAMPLE_CONFIGS = [
  {
    id: 'config-dockerfile-broken',
    name: 'Broken Dockerfile',
    type: 'dockerfile',
    description: 'Dockerfile with missing FROM, bad COPY order, and using latest tag issues.',
    content: `WORKDIR /app

COPY . .

RUN npm install

RUN npm run build

EXPOSE 3000

CMD ["node", "dist/server.js"]`,
  },
  {
    id: 'config-k8s-broken',
    name: 'Broken Kubernetes Deployment',
    type: 'kubernetes',
    description: 'Kubernetes deployment YAML missing resource limits, probes, and namespace.',
    content: `apiVersion: apps/v1
kind: Deployment
metadata:
  name: backend-api
spec:
  replicas: 3
  selector:
    matchLabels:
      app: backend-api
  template:
    metadata:
      labels:
        app: backend-api
    spec:
      containers:
        - name: api
          image: mycompany/backend-api:latest
          ports:
            - containerPort: 3000`,
  },
  {
    id: 'config-compose-broken',
    name: 'Broken Docker Compose',
    type: 'docker-compose',
    description: 'Docker Compose file with deprecated version, no restart policy, and exposed ports.',
    content: `version: "2"

services:
  web:
    build: .
    ports:
      - "3000:3000"
    environment:
      - NODE_ENV=production
      - DB_HOST=db
    depends_on:
      - db

  db:
    image: postgres:latest
    ports:
      - "5432:5432"
    environment:
      - POSTGRES_PASSWORD=mysecretpassword
      - POSTGRES_DB=myapp

  redis:
    image: redis
    ports:
      - "6379:6379"`,
  },
];

// ── Routes ────────────────────────────────────────────────────────────────────

// GET /logs — Return sample log snippets
router.get('/logs', (req, res) => {
  res.json(SAMPLE_LOGS);
});

// GET /configs — Return sample broken configs
router.get('/configs', (req, res) => {
  res.json(SAMPLE_CONFIGS);
});

module.exports = router;
