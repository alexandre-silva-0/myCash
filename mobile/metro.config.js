// Configuração do Metro. Os ajustes abaixo só importam para a versão web (testes no navegador):
// expo-sqlite na web usa WebAssembly e SharedArrayBuffer, que exigem os cabeçalhos COEP/COOP.
// Ref.: https://docs.expo.dev/versions/v58.0.0/sdk/sqlite/
const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);

config.resolver.assetExts.push('wasm');

config.server.enhanceMiddleware = (middleware) => {
  return (req, res, next) => {
    res.setHeader('Cross-Origin-Embedder-Policy', 'credentialless');
    res.setHeader('Cross-Origin-Opener-Policy', 'same-origin');
    middleware(req, res, next);
  };
};

module.exports = config;
