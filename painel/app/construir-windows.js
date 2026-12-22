// Gera o instalador do Windows (dist/Instalar-Painel-do-Almoxarifado.exe).
// No Linux, o electron-builder normalmente precisa do Wine para extrair o desinstalador.
// Aqui usamos o leitor em JavaScript que ele mesmo traz (o mesmo usado no macOS),
// então o Wine não é necessário. No Windows, rode simplesmente: npm run dist
const macos = require('app-builder-lib/out/util/macosVersion');
if (process.platform !== 'win32') macos.isMacOsCatalina = () => true;

const { build, Platform, Arch } = require('electron-builder');
build({ targets: Platform.WINDOWS.createTarget('nsis', Arch.x64), publish: 'never' })
  .then(arqs => console.log('Pronto:\n' + arqs.join('\n')))
  .catch(e => { console.error(e); process.exit(1); });
