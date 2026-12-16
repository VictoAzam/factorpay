# FactorPay

FactorPay é um aplicativo mobile em Expo/React Native para entregadores acompanharem ganhos, custos, reservas financeiras, manutenção da motocicleta e avaliação de corridas.

O projeto foi desenvolvido para Android, iOS e web, com persistência local dos dados no dispositivo.

## Funcionalidades

- **Painel financeiro:** lucro livre acumulado, faturamento bruto, média diária e reservas.
- **Caixinhas:** separação percentual para combustível, manutenção e DAS MEI.
- **Lançamentos diários:** cadastro do valor bruto, quilômetros rodados e situação do DAS.
- **Calculadora de corrida:** análise de lucro líquido, custo por quilômetro e ganho por hora.
- **Tabela de bolso:** comparação rápida entre valor da corrida e distância percorrida.
- **Preços:** atualização de gasolina, álcool, óleo e filtro.
- **Moto:** comparação flex, custo por km, autonomia, intervalo de troca e hodômetro estimado.
- **Controle do DAS:** acompanhamento da meta mensal e data de vencimento.
- **Troca de óleo:** registro da última troca e cálculo dos quilômetros restantes.

## Tecnologias

- Expo SDK 58
- React 19
- React Native 0.88
- React Navigation 7
- Zustand 5
- AsyncStorage
- TypeScript 6
- Lucide React Native
- Expo Haptics
- EAS Build

## Estrutura do projeto

```text
factorpay-app/
├── App.tsx                  # Navegação principal e configuração visual
├── index.ts                 # Registro da aplicação Expo
├── app.json                 # Configuração do aplicativo Expo
├── eas.json                 # Perfis de build e publicação EAS
├── assets/                  # Ícones e recursos gráficos
├── src/
│   ├── components/          # Componentes reutilizáveis
│   ├── domain/              # Regras de cálculo e fórmulas
│   ├── screens/             # Telas da aplicação
│   ├── store/               # Estado global e persistência
│   ├── theme/               # Cores, espaçamentos e raios
│   └── types/               # Contratos de dados TypeScript
└── docs/TECHNICAL.md        # Documentação técnica detalhada
```

## Pré-requisitos

- Node.js LTS
- npm
- Android Studio e/ou simulador iOS, opcional para emuladores
- Aplicativo Expo Go no celular, opcional para execução física

Como o projeto usa o Expo, consulte a versão instalada antes de adicionar ou atualizar APIs nativas:

```json
"expo": "~58.1.3"
```

No Windows, o aplicativo pode ser executado pelo Expo Go sem instalar Android Studio, desde que o computador e o celular estejam na mesma rede.

## Instalação

Na raiz do projeto:

```powershell
cd c:\dev\factorpay-app
npm install
```

Caso o repositório seja clonado em outro ambiente:

```bash
npm install
```

Não é necessário criar arquivos nativos de Android ou iOS. Esses diretórios não fazem parte do projeto e podem ser gerados pelo Expo quando necessário.

## Executando o projeto

Inicie o servidor de desenvolvimento:

```powershell
npm start
```

Também é possível abrir diretamente em uma plataforma:

```powershell
npm run android
npm run ios
npm run web
```

### Pelo celular

1. Instale o Expo Go.
2. Execute `npm start`.
3. Escaneie o QR Code exibido no terminal ou no navegador.
4. Confirme que celular e computador estão na mesma rede Wi-Fi.

Se o QR Code não funcionar em uma rede corporativa ou com isolamento de dispositivos:

```powershell
npx expo start --tunnel
```

## Scripts disponíveis

| Comando | Descrição |
|---|---|
| `npm start` | Inicia o Expo Development Server |
| `npm run android` | Abre o aplicativo no Android |
| `npm run ios` | Abre o aplicativo no iOS |
| `npm run web` | Inicia a versão web |
| `npx tsc --noEmit` | Executa a verificação de tipos |
| `npx expo-doctor` | Diagnostica problemas de compatibilidade Expo |

Não há scripts de lint configurados no `package.json` neste momento.

## Uso básico

### 1. Configurar a motocicleta

Na aba **Moto**, atualize:

- preços de combustível;
- custo do óleo e filtro;
- meta mínima por km;
- meta do DAS;
- intervalo da troca de óleo;
- hodômetro inicial.

### 2. Registrar um dia

Na aba **Diário**:

1. Informe a data no formato `YYYY-MM-DD` (o padrão é a data local atual).
2. Informe o valor bruto ganho.
3. Informe os quilômetros percorridos.
4. Informe se o DAS já foi pago no mês.
5. Revise a prévia das reservas.
6. Selecione **Lançar Dia** ou **Salvar alterações**.

Para corrigir um lançamento, use o botão de lápis no histórico, altere os campos e confirme. Para registrar um dia anterior, altere o campo de data antes de lançar.

Os dados podem ser excluídos pela ação de lixeira no histórico.

### 3. Avaliar uma corrida

Na aba **Corrida**:

1. Informe o valor oferecido.
2. Informe os quilômetros de ida e volta vazia.
3. Opcionalmente, informe o tempo da corrida.
4. Selecione gasolina ou álcool.
5. Analise o veredito e o lucro líquido estimado.

### 4. Registrar manutenção

Na aba **Painel**, use **Registrar Troca de Óleo Agora**. A ação atualiza o ponto da última troca com o hodômetro estimado atual.

## Armazenamento de dados

Os dados são persistidos localmente com Zustand e AsyncStorage, sob a chave:

```text
factorpay-storage-v1
```

Os dados armazenados incluem:

- lançamentos diários;
- histórico de preços;
- configurações da aplicação;
- informações da última troca de óleo.

Os dados não são enviados para um servidor. Excluir os dados do aplicativo ou desinstalá-lo pode remover o histórico local.

## EAS Build

Os perfis disponíveis em `eas.json` são:

- `development`: build de desenvolvimento com cliente de desenvolvimento;
- `preview`: build interna de Android em formato APK;
- `production`: build de produção com incremento automático de versão.

Exemplos:

```powershell
npx eas-cli@latest login
npx eas-cli@latest build --profile development --platform android
npx eas-cli@latest build --profile preview --platform android
npx eas-cli@latest build --profile production --platform android
npx eas-cli@latest build --profile production --platform ios
```

Antes de publicar, substitua ou valide os identificadores e configurações presentes em `app.json`.

## Verificação antes de finalizar alterações

```powershell
npx tsc --noEmit
npx expo-doctor
```

## Documentação técnica

Consulte [docs/TECHNICAL.md](docs/TECHNICAL.md) para regras de cálculo, modelos de dados, persistência, fluxo de telas e orientações de manutenção.

## Leitor de corridas Android

O projeto inclui um módulo Expo local em `modules/factorpay-overlay` que pode ler textos da tela do iFood Entregador e mostrar um card sobreposto com a avaliação da corrida.

Esse recurso exige um Development Build ou Preview APK. O Expo Go não contém serviços de Acessibilidade nem código Kotlin personalizado.

Na aba **Moto**, use:

1. **Permitir sobreposição**;
2. **Ativar leitor**;
3. mantenha o app autorizado nas configurações de Acessibilidade;
4. abra o iFood Entregador para testar.

No Android, o sistema exige ativação manual das permissões. No iOS esse recurso não é disponível por restrições do sistema.

Antes do build, confirme o package name real do iFood Entregador em `modules/factorpay-overlay/android/src/main/res/xml/accessibility_service_config.xml`.

Comandos:

```powershell
npx expo-modules-autolinking search -p android
npx eas-cli@latest build --profile development --platform android
npx eas-cli@latest build --profile preview --platform android
```
