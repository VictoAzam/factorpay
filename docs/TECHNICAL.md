# Documentação Técnica — FactorPay

## 1. Visão geral

O FactorPay é uma aplicação Expo/React Native sem backend. Os dados são mantidos no próprio dispositivo por meio de Zustand com persistência em AsyncStorage.

A aplicação não realiza autenticação, sincronização em nuvem, chamadas HTTP ou operação de banco de dados remoto. Toda a interface é construída com navegação por abas do React Navigation.

## 2. Pilha tecnológica

| Tecnologia | Versão declarada | Papel |
|---|---:|---|
| Expo | ~58.1.3 | Plataforma e ferramentas de execução/build |
| React | 19.3.0 | Modelo de componentes |
| React Native | 0.88.2 | Componentes e APIs nativas |
| React Navigation, abas | @react-navigation/native 7.5.3 / bottom-tabs 7.22.1 | Navegação principal |
| Zustand | 5.1.0 | Estado global |
| AsyncStorage | 2.2.0 | Persistência local JSON |
| TypeScript | ~6.0.3 | Tipagem estática |
| Expo Haptics | ~58.0.8 | Feedback tátil |
| Expo Status Bar | ~58.0.6 | Aparência da barra de status |
| Lucide React Native | ^1.89.0 | Ícones |
| React Native SVG | 15.16.0 | Dependência gráfica do React Native |
| Safe Area Context | ~5.11.1 | Respeito às áreas seguras do dispositivo |

## 3. Arquitetura

```mermaid
flowchart TD
    App[App.tsx] --> Nav[NavigationContainer + Bottom Tabs]
    Nav --> Dashboard[Painel]
    Nav --> Daily[Diário]
    Nav --> Calculator[Calculadora]
    Nav --> Prices[Moto e Preços]

    Dashboard --> Store[Zustand Delivery Store]
    Daily --> Store
    Calculator --> Store
    Prices --> Store

    Store --> Storage[AsyncStorage]
    Store --> Calculations[Domínio de cálculos]
    Calculations --> Models[Tipos TypeScript]

    Dashboard --> Theme[Tokens de tema]
    Daily --> Theme
    Calculator --> Theme
    Prices --> Theme
```

### 3.1 Entrada da aplicação

`index.ts` registra o componente principal com `registerRootComponent`.

`App.tsx` configura:

- `SafeAreaProvider`;
- `NavigationContainer`;
- tema escuro do React Navigation adaptado às cores locais;
- barra inferior com quatro abas;
- `StatusBar` clara.

### 3.2 Separação de responsabilidades

- **`src/screens`**: composição visual e interação;
- **`src/store`**: estado global, mutações e persistência;
- **`src/domain`**: cálculo puro e formatação;
- **`src/types`**: contratos de dados;
- **`src/theme`**: tokens compartilhados;
- **`src/components`**: componentes visuais reutilizáveis, atualmente disponíveis para uso futuro ou modularização.

A maior parte da lógica de domínio é implementada em `src/domain/calculations.ts`, reduzindo cálculos repetidos nas telas.

### 3.3 Leitor Android de corridas

O diretório `modules/factorpay-overlay` contém um módulo Expo local Android:

- `FactorpayOverlayModule`: expõe métodos para React Native e abre configurações do Android;
- `IfoodAccessibilityService`: lê textos visíveis no iFood Entregador e cria o overlay;
- SharedPreferences `factorpay_prefs`: recebe `meta_km` e `custo_km` sincronizados por `App.tsx`;
- `SYSTEM_ALERT_WINDOW`: permite o card sobreposto;
- `BIND_ACCESSIBILITY_SERVICE`: permite leitura da interface autorizada pelo usuário.

A versão Android calcula valor por km, lucro estimado e veredito com as mesmas categorias da calculadora. O custo usado é o menor custo total por km entre gasolina e álcool, incluindo combustível e manutenção.

A leitura é limitada pelo XML de Acessibilidade aos package names configurados no módulo. O usuário deve ativar manualmente o leitor e a sobreposição em cada dispositivo. O iOS não possui módulo Android e não recebe esse recurso.

## 4. Navegação

A navegação utiliza abas inferiores do React Navigation:

| Nome interno | Nome na interface | Tela |
|---|---|---|
| `Painel` | FactorPay • Painel | `DashboardScreen` |
| `Diário` | Lançamentos Diários | `DailyLogsScreen` |
| `Calculadora` | Calculadora de Corrida | `CalculatorScreen` |
| `Preços` | Moto & Preços | `PricesScreen` |

A altura da barra inferior considera o `safe area inset` da parte inferior para evitar sobreposição com gestos, barras de navegação ou indicadores do sistema.

## 5. Modelos de dados

### 5.1 `DailyEntry`

Arquivo: `src/types/models.ts`

```ts
interface DailyEntry {
  id: string;
  date: string;
  grossValue: number;
  kmDriven: number;
  meiPaid: boolean;
}
```

- `date`: formato `YYYY-MM-DD`;
- `grossValue`: faturamento bruto do dia em reais;
- `kmDriven`: distância percorrida no dia;
- `meiPaid`: indica se o DAS do mês já foi considerado pago.

### 5.2 `PriceHistoryEntry`

```ts
interface PriceHistoryEntry {
  id: string;
  date: string;
  gasolinePrice?: number;
  ethanolPrice?: number;
  oilPrice?: number;
  filterPrice?: number;
  note?: string;
}
```

Todos os campos de preço são opcionais. Ao resolver os preços atuais, o aplicativo percorre o histórico em ordem e mantém o último valor válido encontrado para cada tipo.

### 5.3 `AppSettings`

```ts
interface AppSettings {
  pctGas: number;
  pctManut: number;
  pctDas: number;
  dasMeta: number;
  dasRefMonth: string;
  metaKm: number;
  autonomyGas: number;
  autonomyAlc: number;
  oilLitersPerChange: number;
  oilLaborCost: number;
  oilIntervalKm: number;
  initialOdometer: number;
  lastOilChangeKm: number;
}
```

Os percentuais são números decimais:

- `0.11` representa 11%;
- `0.07` representa 7%;
- `0.19` representa 19%.

O mês de referência do DAS usa o formato `YYYY-MM`.

### 5.4 `FuelType`

```ts
type FuelType = 'Gasolina' | 'Álcool';
```

## 6. Estado global e persistência

O store é criado em `src/store/useDeliveryStore.ts`.

### 6.1 Estado

```text
entries
priceHistory
settings
```

### 6.2 Ações

| Ação | Entrada | Resultado |
|---|---|---|
| `addEntry` | lançamento diário sem `id` | adiciona entrada com ID baseado em timestamp |
| `updateEntry` | `id` e campos parciais | atualiza um lançamento existente sem alterar o restante do objeto |
| `deleteEntry` | `id` | remove o lançamento correspondente |

```text
name: factorpay-storage-v1
version: 1
storage: createJSONStorage(() => AsyncStorage)
```

A versão 1 adiciona uma função `migrate` que combina os dados persistidos antigos com `defaultSettings`. Assim, novos campos de configuração não sobrescrevem o estado salvo nem ficam indefinidos. Lançamentos e históricos ausentes são normalizados para listas vazias.

<!-- existing documentation section kept below -->
### 6.3 Persistência

O middleware `persist` usa:

```text
name: factorpay-storage-v1
storage: createJSONStorage(() => AsyncStorage)
```

Zustand serializa o estado para JSON no AsyncStorage. A persistência está na versão 1 e utiliza `migrate` para combinar dados antigos com os novos padrões da aplicação.

### 6.4 Dados iniciais

Na primeira criação do store, o projeto contém um lançamento inicial e um histórico de preço inicial para tornar o aplicativo demonstrável.

Esses dados devem ser tratados como seed data, não como dados reais do usuário:

- lançamento de exemplo: `2026-12-09`, R$ 36,75 e 25 km;
- preços iniciais: gasolina R$ 6,43, álcool R$ 4,29, óleo R$ 40,00 e filtro R$ 30,00.

## 7. Regras de cálculo

Os cálculos ficam em `src/domain/calculations.ts`.

### 7.1 Resolução dos preços atuais

Por padrão:

- gasolina: R$ 6,43;
- álcool: R$ 4,29;
- óleo: R$ 40,00;
- filtro: R$ 30,00.

O histórico é percorrido do início ao fim. Um preço é atualizado somente quando é um número maior que zero.

O custo da troca de óleo é:

$$
C_{troca} = P_{oleo} \times L_{troca} + P_{filtro} + C_{maoObra}
$$

A última data não vazia encontrada no histórico é usada como `lastUpdate`.

### 7.2 Custo por quilômetro

Custo de combustível por km:

$$
C_{gas,km} = \frac{P_{gas}}{A_{gas}}
$$

$$
C_{alc,km} = \frac{P_{alc}}{A_{alc}}
$$

onde `P` é o preço por litro e `A` é a autonomia em km/L.

Custo de manutenção por km:

$$
C_{manut,km} = \frac{C_{troca}}{I_{oleo}}
$$

onde `I_oleo` é o intervalo de troca em quilômetros.

Custo total por km:

$$
C_{gas,total} = C_{gas,km} + C_{manut,km}
$$

$$
C_{alc,total} = C_{alc,km} + C_{manut,km}
$$

O combustível mais barato é definido pelo menor custo de combustível por km, não pelo menor custo total por km. Os dois totais, porém, têm o mesmo custo de manutenção.

Ponto aproximado de vantagem do álcool:

$$
P_{alc,limite} = \frac{P_{gas} \times A_{alc}}{A_{gas}}
$$

O álcool é comparado contra esse valor na tela de preços.

### 7.3 Separação diária

Para um lançamento diário:

$$
R_{gas} = V_{bruto} \times pctGas
$$

$$
R_{manut} = V_{bruto} \times pctManut
$$

Se o DAS ainda não foi pago:

$$
R_{das} = V_{bruto} \times pctDas
$$

Caso contrário:

$$
R_{das} = 0
$$

Reserva total:

$$
R_{total} = R_{gas} + R_{manut} + R_{das}
$$

Lucro livre:

$$
L_{livre} = V_{bruto} - R_{total}
$$

Custo estimado de combustível:

$$
C_{comb,estimado} = KM_{dia} \times C_{comb,maisBarato}
$$

Diferença da reserva de combustível:

$$
D_{gas} = R_{gas} - C_{comb,estimado}
$$

### 7.4 Resumo do painel

O resumo acumula todos os lançamentos:

- faturamento bruto;
- reserva de combustível;
- reserva de manutenção;
- reserva DAS;
- reserva total;
- lucro livre;
- quilômetros;
- custo estimado de combustível.

Média de lucro livre por dia:

$$
MediaDia = \frac{LucroLivreTotal}{QuantidadeDeLancamentos}
$$

Sobra da reserva de combustível:

$$
SobraGas = ReservaGasTotal - CombustivelEstimadoTotal
$$

Faturamento médio por km:

$$
MediaKm = \frac{FaturamentoBruto}{KMTotal}
$$

Os valores ausentes ou divisões por zero são tratados com zero ou com `true` em indicadores de cobertura quando não há km informado.

### 7.5 DAS mensal

Somente lançamentos cuja data inicia com `dasRefMonth` entram no acumulado mensal.

- faltante:

$$
F_{das} = max(0, Meta_{das} - Acumulado_{das})
$$

- progresso:

$$
P_{das} = min(1, Acumulado_{das} / Meta_{das})
$$

O vencimento considerado é o dia 21 do mês de referência. O cálculo usa uma data local criada pela aplicação:

```ts
new Date(refYear, refMonth - 1, 21)
```

A diferença em dias usa `Math.ceil` sobre os milissegundos restantes. Horas são zeradas na data atual para evitar diferença parcial no resultado.

### 7.6 Controle de óleo

O hodômetro estimado é:

$$
H_{estimado} = HodometroInicial + KM_{lancados}
$$

Os quilômetros desde a última troca são:

$$
KM_{desdeTroca} = max(0, H_{estimado} - KM_{ultimaTroca})
$$

Os quilômetros restantes são:

$$
KM_{restantes} = max(0, I_{oleo} - KM_{desdeTroca})
$$

O próximo hodômetro recomendado é:

$$
H_{proximoTroca} = KM_{ultimaTroca} + I_{oleo}
$$

Classificação:

| Condição | Status | Rótulo |
|---|---|---|
| menos de 80% do intervalo | `ok` | EM DIA |
| de 80% a menos de 100% | `soon` | ESTÁ CHEGANDO |
| de 100% a menos de 150% | `recommended` | TROCA RECOMENDADA |
| 150% ou mais | `overdue` | `ATRASADA (+percentual / +quilômetros excedidos)` |

O status `overdue` é calculado a partir do intervalo configurado. O rótulo informa o percentual e os quilômetros excedidos, por exemplo `ATRASADA (+50% / +500 km)`.

A reserva cobre a troca quando:

$$
ReservaManutencaoTotal \ge C_{troca}
$$

### 7.7 Avaliação de corrida

Distância total:

$$
KM_{total} = KM_{ida} + KM_{voltaVazia}
$$

Pagamento por km:

$$
R_{km} = \frac{V_{corrida}}{KM_{total}}
$$

Custo de combustível:

$$
C_{comb} = C_{combustivelKm} \times KM_{total}
$$

Custo de manutenção:

$$
C_{manut} = C_{manutKm} \times KM_{total}
$$

Lucro estimado:

$$
Lucro = V_{corrida} - C_{comb} - C_{manut}
$$

Lucro por km:

$$
Lucro_{km} = \frac{Lucro}{KM_{total}}
$$

Valor mínimo recomendado:

$$
V_{minimo} = KM_{total} \times MetaKm
$$

Ganho por hora:

$$
GanhoHora = \frac{V_{corrida}}{Minutos / 60}
$$

A taxa por hora só é calculada quando o tempo informado é maior que zero.

### 7.8 Veredito da corrida

O veredito usa três comparações:

- `good`: pagamento por km maior ou igual à meta;
- `average`: pagamento por km maior ou igual ao menor custo por km;
- `loss`: pagamento por km abaixo do menor custo por km;
- `idle`: sem distância total informada.

Os rótulos são:

- BOA — Acima da sua meta;
- NA MÉDIA — Cobre o custo;
- PREJUÍZO — Abaixo do custo;
- Informe os dados da corrida.

## 8. Telas

### 8.1 Painel

Calcula um resumo com `useMemo` e o atualiza somente quando `entries`, `priceHistory` ou `settings` mudam.

Exibe:

- lucro livre acumulado;
- bruto e média diária;
- reservas de combustível, manutenção e DAS;
- progresso do DAS;
- progresso e situação da troca de óleo;
- cobertura da reserva de manutenção;
- combustível mais barato;
- cobertura da reserva de combustível.

O registro da troca usa um `Alert` nativo e um feedback tátil de sucesso.

### 8.2 Diário

Mantém estados locais dos campos do formulário:

- valor bruto;
- km;
- flag de DAS pago.

A prévia utiliza `calculateDailyRow` antes de o lançamento ser persistido.

Ao salvar:

- bloqueia valores brutos ou km menores ou iguais a zero;
- cria a data atual no formato `YYYY-MM-DD`;
- dispara feedback tátil;
- limpa os campos;
- mantém o switch de DAS na tela como está.

A lista é renderizada por `FlatList` em ordem fornecida pelo store. Novos lançamentos são inseridos no início da lista.

### 8.3 Calculadora

Mantém os campos como strings para permitir vírgula e outras entradas numéricas parciais.

A conversão decimal usa `parseFloat(valor.replace(',', '.'))`. Os campos vazios são tratados como zero ou `null` conforme a operação.

A tabela de bolso compara valores fixos contra distâncias fixas:

- valores: R$ 6, 8, 10, 12, 14, 16, 18, 20, 25 e 30;
- distâncias: 3, 4, 5, 6, 8, 10, 12 e 15 km.

Cada célula representa:

$$
ValorPorKm = \frac{Valor}{KM}
$$

A cor depende da comparação com `metaKm` e com o menor custo por km.

### 8.4 Moto e Preços

Permite adicionar um registro parcial de preço. Campos não preenchidos permanecem `undefined` e não sobrescrevem o preço atual.

Os parâmetros editáveis são:

- meta mínima por km;
- meta DAS;
- intervalo de troca de óleo;
- hodômetro inicial.

Cada parâmetro é atualizado ao sair do campo, desde que seja um número válido dentro da validação mínima da tela.

## 9. Tema e componentes

O tema fica em `src/theme/tokens.ts` e define:

- `colors`;
- `spacing`;
- `radius`.

A interface adota fundo escuro, superfícies elevadas e cores semânticas para sucesso, alerta e erro.

Componentes disponíveis:

- `MetricCard`: bloco compacto de métrica;
- `ProgressBar`: barra de progresso com valor normalizado entre zero e um.

Apesar de existirem, essas abstrações não são usadas em todas as telas, que possuem estilos locais em `StyleSheet`.

## 10. Testes e validações

Não há framework de testes ou scripts de lint configurados no projeto atual.

Validações disponíveis:

```powershell
npx tsc --noEmit
npx expo-doctor
```

Antes de entregar uma alteração, recomenda-se também executar:

```powershell
npm start
npm run android
npm run web
```

De acordo com o fluxo exigido pelo projeto, arquivos Expo não devem ser alterados sem consultar a documentação correspondente à versão SDK 58.

## 11. Build com EAS

O arquivo `eas.json` exige CLI EAS na versão mínima 28.2.0 e define `appVersionSource: remote`.

### Desenvolvimento

- cliente de desenvolvimento ativo;
- distribuição interna.

### Preview

- distribuição interna;
- Android configurado para gerar APK.

### Production

- incremento automático de versão.

O identificador Android atual é:

```text
com.azamnff.factorpayapp
```

Antes de publicar em uma conta ou organização diferente, valide:

- pacote Android;
- bundle identifier iOS;
- ícones;
- nome e slug;
- project ID do Expo;
- credenciais de assinatura.

## 12. Considerações de qualidade e limitações

### Persistência local

Os dados não têm backup automático em nuvem. Desinstalação, limpeza de dados ou troca de dispositivo podem provocar perda de dados.

Não há implementação atual de:

- autenticação;
- sincronização multi-dispositivo;
- exportação/importação de dados;
- restauração de backup;
- criptografia própria dos dados locais;
- migrador de versão do AsyncStorage;
- migrações futuras ainda devem ser testadas antes de mudanças complexas de esquema;
- telemetria;
- testes automatizados.

### Datas

As datas são obtidas em horário local por `src/domain/date.ts`. A função `getLocalDateString` monta `YYYY-MM-DD` usando ano, mês e dia locais, evitando o deslocamento causado por `toISOString` no fuso do Brasil.

### IDs

Os IDs são gerados com `Date.now().toString()`. Isso pode gerar colisões em operações realizadas exatamente no mesmo milissegundo, especialmente em dispositivos rápidos ou em testes automatizados. Um gerenciador UUID seria mais seguro.

### Números

Os cálculos assumem entradas numéricas válidas e não possuem validação completa de limites superiores. Percentuais maiores que um, intervalos iguais a zero ou preços negativos poderiam produzir resultados incoerentes. A interface deve continuar protegendo esses casos quando o aplicativo evoluir.

### Fórmulas

Alguns cálculos são estimativas operacionais:

- o hodômetro é estimado pela soma dos quilômetros lançados;
- o combustível mais barato usa o melhor custo por litro dividido pela autonomia;
- a manutenção por km considera uma única troca;
- o lucro da corrida não inclui outros custos como pedágios, alimentação, pneus ou depreciação adicional;
- a avaliação não substitui cálculo contábil.

### Estado seed

Os dados iniciais devem ser removidos ou substituídos por estado vazio em uma versão que não seja demonstrativa. Eles podem alterar cálculos e painel logo na primeira execução.

## 13. Padrões recomendados para evolução

- mover validações adicionais para funções puras no domínio;
- adicionar testes unitários aos cálculos;
- adicionar testes de integração ao store;
- validar versões e migrações do AsyncStorage;
- substituir IDs por UUID seguro;
- corrigir a geração de datas locais;
- manter o utilitário de data local coberto por testes;
- criar serviços ou hook para persistência e backup;
- evitar percentuais fixos nas dicas da interface quando os valores forem alterados;
- normalizar entradas negativas ou inválidas;
- separar tipos de dados persistidos de tipos derivados;
- modularizar configurações que atualmente fazem parte do formulário da tela de preços;
- adicionar cenários de loading, erro e estado vazio caso novas integrações sejam introduzidas;
- configurar lint no `package.json` e um script de validação contínua.

## 14. Extensão de preços e preços parciais

Ao registrar um preço novo, o tipo de dado permite que os outros campos sejam omitidos. Durante a resolução:

```text
para cada registro do histórico:
  se o campo de gasolina é número e maior que zero:
    atualizar gasolina atual
  se o campo de álcool é número e maior que zero:
    atualizar álcool atual
  repetir para óleo e filtro
```

Isso permite atualizações incrementais sem exigir o preenchimento de todos os preços.

## 15. Checklist técnico para contribuições

- [ ] preservar tipagem estrita do TypeScript;
- [ ] manter cálculos puros fora das telas quando possível;
- [ ] atualizar `AppSettings` via ações do store;
- [ ] não adicionar APIs nativas sem atualizar dependências pelo Expo;
- [ ] validar em Android e iOS em alterações de navegação ou área segura;
- [ ] validar em versão pequena de tela em alterações das grades;
- [ ] preservar persistência local existente;
- [ ] executar `npx tsc --noEmit`;
- [ ] executar `npx expo-doctor`;
- [ ] testar primeiro uso e execução com dados já persistidos;
- [ ] testar ações vazias, negativas e divisões por zero;
- [ ] revisar documentos após mudar fórmulas ou modelos.
