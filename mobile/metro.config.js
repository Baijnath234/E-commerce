const { getDefaultConfig } = require('expo/metro-config');
const http = require('http');
const path = require('path');

const projectRoot = __dirname;
const workspaceRoot = path.resolve(projectRoot, '..');

const config = getDefaultConfig(projectRoot);

config.watchFolders = [workspaceRoot];
config.resolver.nodeModulesPaths = [
  path.resolve(projectRoot, 'node_modules'),
  path.resolve(workspaceRoot, 'node_modules'),
];

const API_TARGET_HOST = process.env.EXPO_API_PROXY_HOST || '127.0.0.1';
const API_TARGET_PORT = Number(process.env.EXPO_API_PROXY_PORT || 4000);

config.server = {
  ...config.server,
  enhanceMiddleware: (middleware) => {
    return (req, res, next) => {
      if (req.url && (req.url.startsWith('/api/') || req.url.startsWith('/uploads/'))) {
        const headers = { ...req.headers, host: `${API_TARGET_HOST}:${API_TARGET_PORT}` };
        const proxyReq = http.request(
          {
            hostname: API_TARGET_HOST,
            port: API_TARGET_PORT,
            path: req.url,
            method: req.method,
            headers,
          },
          (proxyRes) => {
            res.writeHead(proxyRes.statusCode || 502, proxyRes.headers);
            proxyRes.pipe(res, { end: true });
          },
        );
        proxyReq.on('error', (err) => {
          res.writeHead(502, { 'Content-Type': 'application/json' });
          res.end(
            JSON.stringify({
              success: false,
              error: { message: `API proxy error: ${err.message}` },
            }),
          );
        });
        req.pipe(proxyReq, { end: true });
        return;
      }
      return middleware(req, res, next);
    };
  },
};

module.exports = config;
