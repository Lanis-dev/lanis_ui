const fs = require('node:fs');
const ts = require('typescript');
const vm = require('node:vm');

const compiled = ts.transpileModule(fs.readFileSync('src/services/api.ts', 'utf8'), {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
}).outputText;

// Exercise public API exports with a controlled transport. The logout suite
// separately exercises the real session interceptors.
module.exports = function loadTestApi(client, { now = Date.now, generation = () => 1 } = {}) {
  const api = {};
  const interceptors = { request: { use() {} }, response: { use() {} } };
  vm.runInNewContext(compiled, {
    exports: api, FormData, URLSearchParams, Date: { now },
    window: { location: { pathname: '/dashboard' } },
    require(name) {
      if (name === 'axios') return { default: {
        create: () => Object.assign(Object.create(client), { interceptors }),
        CanceledError: Error,
      } };
      if (name === '../utils/backendConfig') return { getApiBaseUrl: () => 'https://test.invalid' };
      if (name === '../utils/accountDataWrites') return {
        captureAccountDataGeneration: generation, canUseAccountToken: () => true,
      };
      return {};
    },
  }, { filename: 'api.ts' });
  return api;
};
