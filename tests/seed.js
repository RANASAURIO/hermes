// Datos de ejemplo para las pruebas: los mismos de la demostración web (src/demo.js), con tema claro.
const demoSeed = require('../src/demo.js');
module.exports = function seed() {
  const d = demoSeed();
  d.settings.theme = 'light';
  return JSON.stringify(d);
};
