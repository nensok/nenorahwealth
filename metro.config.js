const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);
// Browser preview only: SQLite runs as WebAssembly there and needs these two headers.
config.resolver.assetExts.push('wasm');
config.server.enhanceMiddleware = (next) => (req, res, done) => {
  res.setHeader('Cross-Origin-Embedder-Policy', 'credentialless');
  res.setHeader('Cross-Origin-Opener-Policy', 'same-origin');
  return next(req, res, done);
};
module.exports = config;
