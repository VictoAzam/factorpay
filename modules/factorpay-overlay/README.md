# FactorPay Overlay — módulo Android local

Este módulo Expo local cria um serviço de Acessibilidade e um card de sobreposição para a tela do iFood Entregador.

## Recursos nativos

- `syncConfig`: sincroniza meta por km e custo total por km.
- `isAccessibilityEnabled`: verifica se o serviço está ativo.
- `openAccessibilitySettings`: abre as configurações de Acessibilidade.
- `disableMonitoringService`: desliga o serviço ativo; para reativar, use os ajustes de Acessibilidade do Android.
- `showTestOverlay`: exibe um teste usando o serviço de Acessibilidade ativo.

## Permissões

O popup usa `TYPE_ACCESSIBILITY_OVERLAY` e não precisa de `SYSTEM_ALERT_WINDOW`. O usuário precisa ativar o serviço de Acessibilidade do FactorPay nos ajustes do Android.

## Pacotes monitorados

A configuração atual tenta monitorar:

- `br.com.brainweb.ifood.entregador`
- `com.brainweb.ifood.entregador`

Confirme o package name real do app instalado. É possível consultar no dispositivo com um extrator de package names ou no Android Settings.

## Build

O Expo Go não inclui este módulo. Use um Development Build ou Preview APK:

```powershell
npx eas-cli@latest build --profile development --platform android
npx eas-cli@latest build --profile preview --platform android
```

Antes do build, valide o local module:

```powershell
npx expo-modules-autolinking search -p android
npx tsc --noEmit
npx expo-doctor
```
