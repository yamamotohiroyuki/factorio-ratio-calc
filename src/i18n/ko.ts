import type { DisplayRate } from '../lib/logistics';
import type { Dict } from './ja';

/**
 * 韓国語辞書。`Dict`（= ja.ts の型）で受けているので、キーの漏れも補間引数の食い違いもビルドで落ちる。
 * アイテム名・レシピ名は `public/data/spa/i18n/ko.json`（FactorioLab 由来）が担当する。
 */

const RATE_UNIT: Record<DisplayRate, string> = {
  1: '/초',
  60: '/분',
  3600: '/시간',
};

const PRESET: Record<number, string> = {
  0: '최소 구성 (조립 기계 1 / 돌 화로)',
  1: '업그레이드 (조립 기계 3 / 전기 화로)',
  2: '후반 (주조소, 전자기 공장 등)',
};

export const ko: Dict = {
  common: {
    none: '없음',
    total: '합계',
    fluid: '유체',
    close: '닫기',
    unitMachines: (_count: number) => '대',
    unitBeacons: (_count: number) => '대',
    unitInserters: (_count: number) => '대',
    unitModules: (_count: number) => '개',
    unitBelts: (_count: number) => '개',
    rateUnit: RATE_UNIT,
  },

  app: {
    title: 'Factorio 재료 비율 계산기',
    loading: '데이터를 불러오는 중…',
    loadFailed: (message: string) => `데이터를 불러오지 못했습니다: ${message}`,
    loadFailedHint: 'public/data/spa/data.json 이 있는지 확인해 주세요.',
    targetLabel: '만들 아이템',
    quickTargets: '자주 쓰는 목표:',
    cycleWarning: (itemNames: string[]) =>
      `순환이거나 정의되지 않아 전개를 멈춘 아이템: ${itemNames.join(', ')}`,
    treeHeading: '생산 트리',
    treeHint:
      '각 행은 그 레시피가 시스템 전체에서 필요로 하는 총량입니다. 같은 아이템이 여러 갈래에서 ' +
      '쓰이면 모든 행에 같은 숫자가 나오므로, 자식의 합계는 부모와 일치하지 않습니다. ' +
      '두 번째 이후의 행은 "기출"로 표시되어 처음에는 접혀 있습니다.',
    summaryHeading: '합계',
    copySettings: '설정 복사',
    copySettingsDone: '복사했습니다',
    copySettingsFailed: '복사하지 못했습니다',
    copySettingsTitle: '버그 리포트의 Settings JSON 칸에 붙여넣어 주세요',
    feedbackLink: '버그 / 요청',
    dataCredit: (baseVersion: string) =>
      `데이터: FactorioLab (MIT) / Factorio ${baseVersion} + Space Age`,
  },

  picker: {
    searchPlaceholder: '아이템 이름이나 ID로 검색',
    notFound: '결과 없음',
  },

  settings: {
    heading: '설정',
    langField: '언어 / Language',
    presetField: '기계 프리셋',
    presetLabel: (presetId: number) => PRESET[presetId] ?? `프리셋 ${presetId}`,
    machineRankField: '기계 우선순위 (왼쪽이 최우선)',
    raisePriority: '우선순위 올리기',
    remove: '삭제',
    addMachine: '＋ 기계 추가…',
    moduleField: '모듈 (모든 레시피의 기본값)',
    allSlots: '빈 슬롯 전부',
    moduleCountOption: (count: number) => `${count}개`,
    beaconField: '비콘 (기계 1대당)',
    beaconNoModule: '모듈 없음',
    beaconDecay: (count: number, percent: string) =>
      `2.0의 비콘 감쇠 적용 (${count}대 → 1대당 효과 ${percent}%)`,
    researchField: '연구 보너스',
    miningBonus: '채굴 생산성',
    recipeProductivity: '레시피 생산성',
    recipeProductivityHint:
      '레시피 생산성은 생산성이 허용된 모든 레시피에 일괄로 더하는 기본값입니다. 레시피별 값은 각 행의 ⚙ 에서 바꿀 수 있습니다.',
    logisticsField: '물류',
    beltOption: (beltName: string, throughput: number) => `${beltName} (${throughput}/초)`,
    handSize: '집게 용량',
    inserterThroughput: (perSecond: string) => `= ${perSecond}/초`,
    rateField: '표시 단위',
    maxDepthField: '전개 최대 깊이',
    rawPinnedField: '원료로 고정 중',
    reset: '설정 초기화',
  },

  tree: {
    statusLabel: (status): string => {
      switch (status) {
        case 'ok':
          return '';
        case 'raw':
          return '원료';
        case 'cycle':
          return '순환이라 중단 (원료로 취급)';
        case 'depth':
          return '깊이 상한으로 중단';
        case 'no-recipe':
          return '레시피 불명';
        case 'no-machine':
          return '생산 기계가 정의되어 있지 않음';
      }
    },
    duplicate: '기출',
    duplicateTitle:
      '이 아이템은 트리에 이미 나왔습니다. 숫자는 시스템 전체의 총량이라 첫 행과 같습니다.',
    conversionTitle: (name: string) => `${name} 환산`,
    byproducts: '부산물:',
    recipe: '레시피',
    recipeOption: (recipeName: string, recipeId: string) => `${recipeName} (${recipeId})`,
    machine: '기계',
    module: '모듈',
    useGlobal: '공통 설정 따르기',
    beacon: '비콘',
    recipeProductivity: '이 레시피의 생산성',
    recipeProductivityHint: '비워 두면 공통 설정을 따릅니다',
    effects: (speed: string, productivity: string, consumption: string) =>
      `속도 ×${speed} / 생산성 ×${productivity} / 전력 ×${consumption}`,
    perMachine: (rate: string) => `1대 = ${rate}`,
    power: (power: string) => `전력 ${power}`,
    plusBeacon: (power: string) => ` + 비콘 ${power}`,
    expandAgain: '여기서부터 다시 전개',
    cutHere: '여기서 중단 (원료로 취급)',
    resetRecipe: '레시피를 기본값으로',
  },

  summary: {
    powerCard: '전력 · 공해',
    machineUsage: '기계 (가동 중)',
    drain: '대기 전력 (드레인)',
    beacon: '비콘 (공유 없음 기준 상한)',
    pollution: '공해',
    rawCard: '필요한 원료 · 자원',
    kindResource: '채굴/퍼올림',
    kindRaw: '중단',
    beltEquivalent: (formatted: string, _count: number) => `벨트 ${formatted}개`,
    machinesCard: '필요한 기계 (합계)',
    builtCount: (count: number) => `건설 ${count}대`,
    noSharing: '공유 없음 환산',
    perRecipeCard: '레시피별 내역',
    thRecipe: '레시피',
    thMachine: '기계',
    thMachineCount: '대수',
    thCrafts: '제작',
    thPower: '전력',
    byproductsCard: '부산물',
    byproductsHint:
      '자동으로 소비처에 돌리지 않습니다. 남는다면 크래킹 등의 처리가 필요합니다.',
    logisticsCard: '물류 (아이템별)',
    thItem: '아이템',
    thProduced: '생산',
    beltCount: (formatted: string, _count: number) => `${formatted}개`,
    inserterCount: (formatted: string, _count: number) => `${formatted}대`,
  },

  blueprint: {
    card: '청사진',
    copy: '청사진 복사',
    copied: '복사했습니다',
    counts: (machines: number, recipes: number) => `기계 ${machines}대 / 레시피 ${recipes}종`,
    empty: '청사진으로 만들 수 있는 기계가 없습니다.',
    tooMany: (machines: number, limit: number) =>
      `기계가 ${machines}대로 상한 ${limit}대를 넘어 생성하지 않습니다. ` +
      '목표 속도를 낮추거나, 이미 양산 중인 아이템을 "여기서 중단"으로 원료 취급해 주세요.',
    layoutHint:
      '필요한 대수의 기계를 레시피별로 늘어놓은 것입니다. 벨트 · 파이프 · 투입기 · 전봇대는 ' +
      '포함하지 않습니다. 대수 비율은 맞지만 효율을 최적화한 배치는 아닙니다.',
    beaconHint: (beacons: number) =>
      `비콘 ${beacons}대는 포함되지 않습니다. 범위 3의 인접이 효과를 좌우하므로, ` +
      '늘어놓기만 한 비콘은 하나도 효과를 내지 못하고, 붙여넣은 실물은 계산한 성능이 나오지 않습니다.',
    excludedHint: (machines: number) =>
      `채굴기 · 펌프 ${machines}대는 포함되지 않습니다. 자원 지대나 물 위에서만 설치되기 때문입니다.`,
    recipelessHint:
      '화로 · 재활용기처럼 투입물로 레시피가 정해지는 기계에는 레시피를 설정하지 않았습니다.',
    manualCopy: '클립보드에 쓰지 못했습니다. 아래 문자열을 선택해 복사해 주세요.',
  },

  release: {
    title: '변경 내역',
    kind: { feat: '새 기능', fix: '수정', perf: '개선' },
    empty: '아직 릴리스가 없습니다.',
    internalOnly: '내부 변경만 있습니다.',
    githubLink: 'GitHub 릴리스 목록',
  },

  note: {
    moduleIneffective: (moduleName: string) =>
      `${moduleName}은(는) 이 레시피에서 효과가 없어 장착하지 않았습니다`,
    burnerMachine: '연료식 (전력에 계상하지 않습니다)',
  },
};
