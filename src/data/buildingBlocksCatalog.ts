import {
  Building,
  BuildingBlockTemplate,
  BlockCategory,
  ComplexPresetTemplate,
  Point,
} from '../types';

/**
 * Categories of Astana building blocks with display labels and Lucide icon names
 */
export const BLOCK_CATEGORIES: {
  id: BlockCategory;
  labelRu: string;
  descriptionRu: string;
  icon: string;
}[] = [
  {
    id: 'linear',
    labelRu: 'Прямые блоки',
    descriptionRu: 'Линейные секции, рядовые корпуса и коммерческие стилобаты',
    icon: 'Square',
  },
  {
    id: 'corner',
    labelRu: 'Угловые секции',
    descriptionRu: 'Г-образные и тупоугольные секции для формирования дворов',
    icon: 'CornerDownRight',
  },
  {
    id: 'u_shape',
    labelRu: 'П-образные каре',
    descriptionRu: 'Классические астанинские каре-дворы (типология Highvill)',
    icon: 'Maximize2',
  },
  {
    id: 'tower',
    labelRu: 'Башни-свечки',
    descriptionRu: 'Высотные вертикальные доминанты (25–35 этажей)',
    icon: 'Building2',
  },
  {
    id: 'curved',
    labelRu: 'Радиусные секции',
    descriptionRu: 'Дуговые и волновые корпуса (вдоль набережной Ишима и Expo)',
    icon: 'Circle',
  },
  {
    id: 'arch',
    labelRu: 'Блоки с арками',
    descriptionRu: 'Корпуса с открытыми ветровыми проёмами и порталами',
    icon: 'DoorOpen',
  },
  {
    id: 'environmental',
    labelRu: 'Ветрозащита',
    descriptionRu: 'Хвойные лесополосы, живые изгороди и дефлекторные экраны',
    icon: 'Trees',
  },
  {
    id: 'amenity',
    labelRu: 'Дворовые зоны',
    descriptionRu: 'Детские городки, воркаут-зоны и спортивные площадки',
    icon: 'Gamepad2',
  },
];

/**
 * Generate regular polygon points normalized around center (0.5, 0.5)
 */
function createRegularPolygonPoints(sides: number, radius: number): Point[] {
  const points: Point[] = [];
  for (let i = 0; i < sides; i++) {
    const angle = (i * 2 * Math.PI) / sides - Math.PI / 2;
    points.push({
      x: Math.round((0.5 + radius * Math.cos(angle)) * 1000) / 1000,
      y: Math.round((0.5 + radius * Math.sin(angle)) * 1000) / 1000,
    });
  }
  return points;
}

/**
 * Generate smooth arc ribbon points
 */
function createArcRibbonPoints(
  cx: number,
  cy: number,
  rOuter: number,
  rInner: number,
  startDeg: number,
  endDeg: number,
  steps: number
): Point[] {
  const outer: Point[] = [];
  const inner: Point[] = [];

  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const deg = startDeg + t * (endDeg - startDeg);
    const rad = (deg * Math.PI) / 180;

    outer.push({
      x: Math.round((cx + rOuter * Math.cos(rad)) * 1000) / 1000,
      y: Math.round((cy - rOuter * Math.sin(rad)) * 1000) / 1000,
    });

    inner.push({
      x: Math.round((cx + rInner * Math.cos(rad)) * 1000) / 1000,
      y: Math.round((cy - rInner * Math.sin(rad)) * 1000) / 1000,
    });
  }

  // Reverse inner arc to form a closed CCW polygon
  return [...outer, ...inner.reverse()];
}

/**
 * Complete catalog of authentic Astana building and environmental blocks
 */
export const BUILDING_BLOCK_CATALOG: BuildingBlockTemplate[] = [
  // ==========================================
  // 1. LINEAR SLABS (Прямые блоки)
  // ==========================================
  {
    id: 'linear-2sec',
    name: '2-секционный блок (12 эт)',
    nameRu: '2-секционный жилой корпус',
    category: 'linear',
    type: 'residential',
    defaultHeight: 36,
    defaultFloors: 12,
    color: '#475569',
    description:
      'Компактный двухподъездный корпус. Базовый элемент астанинской застройки средней этажности.',
    icon: 'Square',
    defaultScale: { width: 0.16, height: 0.07 },
    windImpactRu:
      'Создает умеренное затенение на подветренной стороне. При перпендикулярном ветре образует локальное ускорение на торцах.',
    defaultPoints: [
      { x: 0.12, y: 0.35 },
      { x: 0.88, y: 0.35 },
      { x: 0.88, y: 0.65 },
      { x: 0.12, y: 0.65 },
    ],
  },
  {
    id: 'linear-4sec',
    name: '4-секционная пластина (16 эт)',
    nameRu: 'Длинная 4-секционная пластина',
    category: 'linear',
    type: 'residential',
    defaultHeight: 48,
    defaultFloors: 16,
    color: '#334155',
    description:
      'Протяженный многоподъездный жилой дом (пластина). Характерен для правого берега и магистралей левого берега.',
    icon: 'Square',
    defaultScale: { width: 0.28, height: 0.07 },
    windImpactRu:
      'Крупное аэродинамическое препятствие. Защищает двор от фонового степного ветра, но создает турбулентный след.',
    defaultPoints: [
      { x: 0.06, y: 0.38 },
      { x: 0.94, y: 0.38 },
      { x: 0.94, y: 0.62 },
      { x: 0.06, y: 0.62 },
    ],
  },
  {
    id: 'stylobate-low',
    name: 'Коммерческий стилобат (2 эт, 7м)',
    nameRu: 'Низкоэтажный стилобат',
    category: 'linear',
    type: 'commercial',
    defaultHeight: 7,
    defaultFloors: 2,
    color: '#94a3b8',
    description:
      'Широкая подошва для супермаркетов, паркинга и ритейла. Объединяет высотные башни в единый ансамбль.',
    icon: 'Square',
    defaultScale: { width: 0.24, height: 0.16 },
    windImpactRu:
      'Приземный стилобат плавно направляет нисходящие потоки от башен вверх, смягчая удары ветра о тротуар.',
    defaultPoints: [
      { x: 0.10, y: 0.20 },
      { x: 0.90, y: 0.20 },
      { x: 0.90, y: 0.80 },
      { x: 0.10, y: 0.80 },
    ],
  },
  {
    id: 'linear-stepped-cascade',
    name: 'Каскадный блок (10–18 эт)',
    nameRu: 'Ступенчатый каскадный корпус',
    category: 'linear',
    type: 'residential',
    defaultHeight: 54,
    defaultFloors: 18,
    color: '#475569',
    description:
      'Корпус с перепадом этажности и террасами на верхних ярусах. Популярен в современных проектах BI Group и Bazis-A.',
    icon: 'Layers',
    defaultScale: { width: 0.22, height: 0.14 },
    windImpactRu:
      'Ступенчатый профиль снижает отрывной вихрь на наветренной стороне по сравнению с монолитной стеной.',
    defaultPoints: [
      { x: 0.10, y: 0.26 },
      { x: 0.62, y: 0.26 },
      { x: 0.62, y: 0.46 },
      { x: 0.90, y: 0.46 },
      { x: 0.90, y: 0.74 },
      { x: 0.38, y: 0.74 },
      { x: 0.38, y: 0.54 },
      { x: 0.10, y: 0.54 },
    ],
  },

  // ==========================================
  // 2. CORNER BLOCKS (Угловые секции)
  // ==========================================
  {
    id: 'corner-90-l',
    name: 'Г-образный угол 90° (12 эт)',
    nameRu: 'Г-образная поворотная секция',
    category: 'corner',
    type: 'residential',
    defaultHeight: 36,
    defaultFloors: 12,
    color: '#475569',
    description:
      'Прямоугольный угол для формирования замкнутых и полузамкнутых дворовых пространств.',
    icon: 'CornerDownRight',
    defaultScale: { width: 0.18, height: 0.18 },
    windImpactRu:
      'Внутренний угол образует застойную ветровую тень (тихий карман), внешний угол вызывает завихрение потока.',
    defaultPoints: [
      { x: 0.16, y: 0.16 },
      { x: 0.46, y: 0.16 },
      { x: 0.46, y: 0.54 },
      { x: 0.84, y: 0.54 },
      { x: 0.84, y: 0.84 },
      { x: 0.16, y: 0.84 },
    ],
  },
  {
    id: 'corner-obtuse-135',
    name: 'Угловой блок 135° (тупой угол)',
    nameRu: 'Секция с разворотом 135°',
    category: 'corner',
    type: 'residential',
    defaultHeight: 42,
    defaultFloors: 14,
    color: '#3b4252',
    description:
      'Поворотная секция под 135 градусов для диагональных проспектов (типология ул. Сыганак и пр. Мәңгілік Ел).',
    icon: 'CornerDownRight',
    defaultScale: { width: 0.22, height: 0.18 },
    windImpactRu:
      'Обтекаемая форма по отношению к косому юго-западному ветру. Снижает лобовое аэродинамическое сопротивление.',
    defaultPoints: [
      { x: 0.12, y: 0.76 },
      { x: 0.46, y: 0.24 },
      { x: 0.88, y: 0.24 },
      { x: 0.88, y: 0.50 },
      { x: 0.54, y: 0.50 },
      { x: 0.26, y: 0.88 },
    ],
  },

  // ==========================================
  // 3. U-SHAPED BLOCKS (П-образные каре)
  // ==========================================
  {
    id: 'u-shape-kare',
    name: 'П-образное каре «Highvill» (16 эт)',
    nameRu: 'П-образный блок каре',
    category: 'u_shape',
    type: 'residential',
    defaultHeight: 48,
    defaultFloors: 16,
    color: '#1e293b',
    description:
      'Классический трехсторонний квартал с изолированным внутренним двором, как в ЖК Highvill и Триумф Астаны.',
    icon: 'Maximize2',
    defaultScale: { width: 0.24, height: 0.22 },
    windImpactRu:
      'При раскрытии на подветренную сторону создает идеальный тихий микроклимат во дворе (<3 м/с). При раскрытии навстречу ветру может работать как ловушка.',
    defaultPoints: [
      { x: 0.12, y: 0.15 },
      { x: 0.88, y: 0.15 },
      { x: 0.88, y: 0.85 },
      { x: 0.66, y: 0.85 },
      { x: 0.66, y: 0.42 },
      { x: 0.34, y: 0.42 },
      { x: 0.34, y: 0.85 },
      { x: 0.12, y: 0.85 },
    ],
  },

  // ==========================================
  // 4. TOWER BLOCKS (Башни-свечки)
  // ==========================================
  {
    id: 'tower-square-30',
    name: 'Башня-доминанта (30 эт, 90м)',
    nameRu: 'Высотная квадратная башня',
    category: 'tower',
    type: 'residential',
    defaultHeight: 90,
    defaultFloors: 30,
    color: '#0f172a',
    description:
      'Вертикальный акцент со скошенными углами. Характерен для левобережных ансамблей нового административного центра.',
    icon: 'Building2',
    defaultScale: { width: 0.11, height: 0.11 },
    windImpactRu:
      'Вызывает сильный нисходящий поток (downwash vortex) у основания и ускорение ветра вокруг углов.',
    defaultPoints: [
      { x: 0.28, y: 0.20 },
      { x: 0.72, y: 0.20 },
      { x: 0.80, y: 0.28 },
      { x: 0.80, y: 0.72 },
      { x: 0.72, y: 0.80 },
      { x: 0.28, y: 0.80 },
      { x: 0.20, y: 0.72 },
      { x: 0.20, y: 0.28 },
    ],
  },
  {
    id: 'tower-cylinder-25',
    name: 'Цилиндрическая башня (25 эт, 75м)',
    nameRu: 'Круглая аэродинамичная башня',
    category: 'tower',
    type: 'residential',
    defaultHeight: 75,
    defaultFloors: 25,
    color: '#1e1b4b',
    description:
      'Круглая башня с плавным аэродинамическим контуром, аналогичная башням ЖК «Северное Сияние».',
    icon: 'Circle',
    defaultScale: { width: 0.11, height: 0.11 },
    windImpactRu:
      'Минимальный коэффициент лобового сопротивления среди высоток. Плавный отрыв пограничного слоя снижает порывы.',
    defaultPoints: createRegularPolygonPoints(16, 0.38),
  },

  // ==========================================
  // 5. CURVED BLOCKS (Радиусные дуги)
  // ==========================================
  {
    id: 'curved-arc-section',
    name: 'Дуговой радиусный корпус (14 эт)',
    nameRu: 'Радиусный дуговой блок (Ишим / Expo)',
    category: 'curved',
    type: 'residential',
    defaultHeight: 42,
    defaultFloors: 14,
    color: '#2563eb',
    description:
      'Элегантная дуговая секция, формирующая полукруглые набережные площади и курдонеры выставочного района Expo.',
    icon: 'Circle',
    defaultScale: { width: 0.26, height: 0.13 },
    windImpactRu:
      'Выпуклая сторона плавно распределяет ветер по сторонам; вогнутая создает защищенную безветренную чашу.',
    defaultPoints: createArcRibbonPoints(0.5, 1.08, 0.72, 0.50, 126, 54, 7),
  },

  // ==========================================
  // 6. COURTYARD ARCH BLOCK (Блоки с арками)
  // ==========================================
  {
    id: 'courtyard-arch-block',
    name: 'Корпус с ветровой аркой (12 эт)',
    nameRu: 'Секция со сквозным проёмом',
    category: 'arch',
    type: 'residential',
    defaultHeight: 36,
    defaultFloors: 12,
    color: '#475569',
    description:
      'Жилой дом с открытым пешеходным арочным порталом на уровне 1–2 этажей для прохода внутрь квартала.',
    icon: 'DoorOpen',
    defaultScale: { width: 0.24, height: 0.08 },
    windImpactRu:
      'ВНИМАНИЕ: Арка работает как сопло Вентури. Разница давлений вызывает резкое ускорение сквозного потока до 2-кратных скоростей.',
    defaultPoints: [
      { x: 0.10, y: 0.30 },
      { x: 0.90, y: 0.30 },
      { x: 0.90, y: 0.70 },
      { x: 0.58, y: 0.70 },
      { x: 0.58, y: 0.38 },
      { x: 0.42, y: 0.38 },
      { x: 0.42, y: 0.70 },
      { x: 0.10, y: 0.70 },
    ],
  },

  // ==========================================
  // 7. ENVIRONMENTAL ELEMENTS (Ветрозащита)
  // ==========================================
  {
    id: 'windbreak-spruce-belt',
    name: 'Защитная лесополоса (ель/сосна)',
    nameRu: 'Многорядная хвойная посадка',
    category: 'environmental',
    type: 'windbreak_trees',
    defaultHeight: 12,
    color: '#22c55e',
    porosity: 0.55,
    description:
      'Плотная посадка сибирской ели и сосны. Главный природный щит Астаны от степных метелей и буранов.',
    icon: 'Trees',
    defaultScale: { width: 0.20, height: 0.05 },
    windImpactRu:
      'Оптимальная пористость ~50% гасит до 50% кинетической энергии ветра, не создавая вихревого вакуума за собой.',
    defaultPoints: [
      { x: 0.06, y: 0.32 },
      { x: 0.94, y: 0.32 },
      { x: 0.94, y: 0.68 },
      { x: 0.06, y: 0.68 },
    ],
  },
  {
    id: 'deflector-screen',
    name: 'Аэродинамический дефлектор (4м)',
    nameRu: 'Ветрозащитный отражающий экран',
    category: 'environmental',
    type: 'deflector',
    defaultHeight: 4.5,
    color: '#38bdf8',
    porosity: 0.20,
    description:
      'Перфорированный наклонный экран из закаленного стекла и алюминия для отклонения приземных ветровых струй.',
    icon: 'Shield',
    defaultScale: { width: 0.14, height: 0.03 },
    windImpactRu:
      'Отклоняет приземные потоки вверх над головами пешеходов возле входных групп и входов в подъезды.',
    defaultPoints: [
      { x: 0.08, y: 0.40 },
      { x: 0.92, y: 0.40 },
      { x: 0.92, y: 0.60 },
      { x: 0.08, y: 0.60 },
    ],
  },

  // ==========================================
  // 8. AMENITIES (Дворовые площадки)
  // ==========================================
  {
    id: 'amenity-playground',
    name: 'Детская площадка (защищенная)',
    nameRu: 'Игровой городок с покрытием',
    category: 'amenity',
    type: 'amenity',
    defaultHeight: 3.5,
    color: '#f59e0b',
    porosity: 0.85,
    description:
      'Детский игровой комплекс с горками, перголами и безопасным тартановым покрытием. Требует штилевой зоны.',
    icon: 'Gamepad2',
    defaultScale: { width: 0.12, height: 0.12 },
    windImpactRu:
      'Критерий комфорта Лоусона: скорость ветра строго < 4 м/с. Размещать исключительно в глубоких ветровых карманах.',
    defaultPoints: [
      { x: 0.15, y: 0.15 },
      { x: 0.85, y: 0.15 },
      { x: 0.85, y: 0.85 },
      { x: 0.15, y: 0.85 },
    ],
  },
  {
    id: 'amenity-sports-court',
    name: 'Спортивная площадка (корт/воркаут)',
    nameRu: 'Универсальная спортплощадка',
    category: 'amenity',
    type: 'amenity',
    defaultHeight: 4.0,
    color: '#ec4899',
    porosity: 0.75,
    description:
      'Огороженная площадка для стритбола, мини-футбола и уличных тренажеров с защитной сеткой.',
    icon: 'Activity',
    defaultScale: { width: 0.16, height: 0.10 },
    windImpactRu:
      'Комфортная скорость 4–8 м/с. Порывы выше 10 м/с мешают траектории мяча и вызывают переохлаждение спортсменов.',
    defaultPoints: [
      { x: 0.10, y: 0.22 },
      { x: 0.90, y: 0.22 },
      { x: 0.90, y: 0.78 },
      { x: 0.10, y: 0.78 },
    ],
  },
  {
    id: 'rotunda-pavilion',
    name: 'Парковый павильон / беседка',
    nameRu: 'Дворовая крытая ротонда',
    category: 'amenity',
    type: 'commercial',
    defaultHeight: 5.0,
    color: '#8b5cf6',
    porosity: 0.60,
    description:
      'Восьмигранная крытая беседка для тихого отдыха жителей пожилого возраста и настольных игр.',
    icon: 'Compass',
    defaultScale: { width: 0.08, height: 0.08 },
    windImpactRu:
      'Полуоткрытая конструкция частично задерживает боковой ветер и создает микроклиматическое укрытие.',
    defaultPoints: createRegularPolygonPoints(8, 0.40),
  },
];

// ==========================================
// PRESET TEMPLATES (Готовые типовые комплексы Астаны)
// ==========================================

export const COMPLEX_PRESET_TEMPLATES: ComplexPresetTemplate[] = [
  // 1. ДВОР-КОЛОДЕЦ (КАРЕ)
  {
    id: 'preset_kare_courtyard',
    name: 'Двор-колодец (Каре)',
    nameRu: 'Замкнутый двор-каре (типология Highvill / Триумф)',
    category: 'u_shape',
    district: 'Алматинский / Есильский район',
    coords: [51.1283, 71.4305],
    description:
      'Классический замкнутый периметральный квартал Астаны с высокими корпусами (12–16 этажей). Во внутреннем дворе создается защищенный микроклимат, однако на внешних углах и в узких проездах формируются мощные угловые вихри.',
    aerodynamicNotes:
      'Замкнутый периметр снижает скорость ветра во дворе до 1.5–3.5 м/с при штормовом ветре 15 м/с снаружи. Критическая зона риска — южный въездной створ и внешние торцы зданий, где поток отрывается с ускорением до 18 м/с.',
    windRisk: 'medium',
    defaultWind: {
      speed: 15,
      direction: 225, // SW
    },
    buildings: [
      // Северный закрывающий блок (пластина)
      {
        id: 'kare-b-north',
        name: 'Корпус 1 (Северный 16 эт)',
        type: 'residential',
        height: 48,
        floors: 16,
        color: '#334155',
        points: [
          { x: 0.18, y: 0.16 },
          { x: 0.82, y: 0.16 },
          { x: 0.82, y: 0.24 },
          { x: 0.18, y: 0.24 },
        ],
      },
      // Западный жилой блок
      {
        id: 'kare-b-west',
        name: 'Корпус 2 (Западный 12 эт)',
        type: 'residential',
        height: 36,
        floors: 12,
        color: '#475569',
        points: [
          { x: 0.18, y: 0.24 },
          { x: 0.26, y: 0.24 },
          { x: 0.26, y: 0.74 },
          { x: 0.18, y: 0.74 },
        ],
      },
      // Восточный жилой блок
      {
        id: 'kare-b-east',
        name: 'Корпус 3 (Восточный 12 эт)',
        type: 'residential',
        height: 36,
        floors: 12,
        color: '#475569',
        points: [
          { x: 0.74, y: 0.24 },
          { x: 0.82, y: 0.24 },
          { x: 0.82, y: 0.74 },
          { x: 0.74, y: 0.74 },
        ],
      },
      // Южное левое крыло
      {
        id: 'kare-b-south-left',
        name: 'Корпус 4А (Юго-западный 10 эт)',
        type: 'residential',
        height: 30,
        floors: 10,
        color: '#475569',
        points: [
          { x: 0.18, y: 0.74 },
          { x: 0.44, y: 0.74 },
          { x: 0.44, y: 0.82 },
          { x: 0.18, y: 0.82 },
        ],
      },
      // Южное правое крыло
      {
        id: 'kare-b-south-right',
        name: 'Корпус 4Б (Юго-восточный 10 эт)',
        type: 'residential',
        height: 30,
        floors: 10,
        color: '#475569',
        points: [
          { x: 0.56, y: 0.74 },
          { x: 0.82, y: 0.74 },
          { x: 0.82, y: 0.82 },
          { x: 0.56, y: 0.82 },
        ],
      },
      // Центральная детская площадка
      {
        id: 'kare-playground',
        name: 'Детская площадка',
        type: 'amenity',
        height: 3.5,
        color: '#f59e0b',
        porosity: 0.85,
        points: [
          { x: 0.38, y: 0.38 },
          { x: 0.62, y: 0.38 },
          { x: 0.62, y: 0.54 },
          { x: 0.38, y: 0.54 },
        ],
      },
      // Спортивный корт
      {
        id: 'kare-sport',
        name: 'Спортплощадка',
        type: 'amenity',
        height: 4.0,
        color: '#ec4899',
        porosity: 0.75,
        points: [
          { x: 0.38, y: 0.58 },
          { x: 0.62, y: 0.58 },
          { x: 0.62, y: 0.68 },
          { x: 0.38, y: 0.68 },
        ],
      },
      // Защитная посадка перед южным створом
      {
        id: 'kare-tree-belt',
        name: 'Еловая ветрозащита южного створа',
        type: 'windbreak_trees',
        height: 12,
        color: '#22c55e',
        porosity: 0.55,
        points: [
          { x: 0.42, y: 0.86 },
          { x: 0.58, y: 0.86 },
          { x: 0.58, y: 0.90 },
          { x: 0.42, y: 0.90 },
        ],
      },
    ],
  },

  // 2. БАШЕННЫЙ КОМПЛЕКС С КОРИДОРОМ
  {
    id: 'preset_tower_canyon',
    name: 'Башенный комплекс с коридором',
    nameRu: 'Высотный ансамбль с ветровым каньоном («Северное Сияние»)',
    category: 'tower',
    district: 'Есильский район (бульвар Нұржол)',
    coords: [51.1278, 71.4282],
    description:
      'Группа из трех высотных доминант (28–36 этажей), объединенных торговым стилобатом. Типичная планировочная ошибка Астаны: башни образуют узкий ветровой каньон, где скорость степного ветра удваивается из-за эффекта Вентури.',
    aerodynamicNotes:
      'Эффект аэродинамической трубы (Venturi): между цилиндрической и квадратной башней скорость потока разгоняется с 14 до 24+ м/с. На пешеходном стилобате ветер срывает головные уборы и делает перемещение крайне опасным.',
    windRisk: 'critical',
    defaultWind: {
      speed: 16,
      direction: 240, // WSW
    },
    buildings: [
      // Башня 1 (Северная квадратная)
      {
        id: 'tower-c-1',
        name: 'Башня А (32 эт, 96м)',
        type: 'residential',
        height: 96,
        floors: 32,
        color: '#0f172a',
        points: [
          { x: 0.24, y: 0.22 },
          { x: 0.38, y: 0.22 },
          { x: 0.38, y: 0.36 },
          { x: 0.24, y: 0.36 },
        ],
      },
      // Башня 2 (Центральная цилиндрическая)
      {
        id: 'tower-c-2',
        name: 'Башня Б «Цилиндр» (36 эт, 108м)',
        type: 'residential',
        height: 108,
        floors: 36,
        color: '#1e1b4b',
        points: [
          { x: 0.58, y: 0.25 },
          { x: 0.68, y: 0.22 },
          { x: 0.74, y: 0.28 },
          { x: 0.74, y: 0.38 },
          { x: 0.68, y: 0.44 },
          { x: 0.58, y: 0.44 },
          { x: 0.52, y: 0.38 },
          { x: 0.52, y: 0.28 },
        ],
      },
      // Башня 3 (Южная доминанта)
      {
        id: 'tower-c-3',
        name: 'Башня В (28 эт, 84м)',
        type: 'residential',
        height: 84,
        floors: 28,
        color: '#0f172a',
        points: [
          { x: 0.38, y: 0.58 },
          { x: 0.52, y: 0.58 },
          { x: 0.52, y: 0.72 },
          { x: 0.38, y: 0.72 },
        ],
      },
      // Коммерческий стилобат
      {
        id: 'tower-stylobate',
        name: 'Галерея стилобата (2 эт)',
        type: 'commercial',
        height: 7,
        floors: 2,
        color: '#94a3b8',
        points: [
          { x: 0.20, y: 0.40 },
          { x: 0.74, y: 0.40 },
          { x: 0.74, y: 0.54 },
          { x: 0.20, y: 0.54 },
        ],
      },
      // Ветрозащитный экран в каньоне
      {
        id: 'tower-deflector',
        name: 'Дефлектор ветрового коридора',
        type: 'deflector',
        height: 4.5,
        color: '#38bdf8',
        porosity: 0.25,
        points: [
          { x: 0.42, y: 0.27 },
          { x: 0.50, y: 0.27 },
          { x: 0.50, y: 0.30 },
          { x: 0.42, y: 0.30 },
        ],
      },
      // Хвойная полоса на наветренной стороне
      {
        id: 'tower-spruce',
        name: 'Ветрозащитная посадка сосен',
        type: 'windbreak_trees',
        height: 12,
        color: '#22c55e',
        porosity: 0.55,
        points: [
          { x: 0.12, y: 0.48 },
          { x: 0.16, y: 0.48 },
          { x: 0.16, y: 0.76 },
          { x: 0.12, y: 0.76 },
        ],
      },
    ],
  },

  // 3. КВАРТАЛ С АРКОЙ
  {
    id: 'preset_quarter_with_arch',
    name: 'Квартал с аркой',
    nameRu: 'Монументальный квартал с ветровой аркой-соплом',
    category: 'arch',
    district: 'Сарыаркинский район (пр. Богенбая)',
    coords: [51.1712, 71.4195],
    description:
      'Торжественный фасад с центральным 12-этажным порталом и сквозной пешеходной аркой на первом этаже. При южном и юго-западном ветре арка срабатывает как аэродинамическое сопло, втягивая воздух с наветренной площади внутрь двора.',
    aerodynamicNotes:
      'Арочный эффект (Arch Jetting): ветер с огромного наветренного фасада устремляется в единственное отверстие на уровне земли. Локальное ускорение потока достигает +80% по сравнению с открытой степью.',
    windRisk: 'critical',
    defaultWind: {
      speed: 15,
      direction: 225,
    },
    buildings: [
      // Западное крыло
      {
        id: 'arch-b-west',
        name: 'Корпус 1 (Западное крыло 14 эт)',
        type: 'residential',
        height: 42,
        floors: 14,
        color: '#475569',
        points: [
          { x: 0.14, y: 0.26 },
          { x: 0.40, y: 0.26 },
          { x: 0.40, y: 0.35 },
          { x: 0.14, y: 0.35 },
        ],
      },
      // Восточное крыло
      {
        id: 'arch-b-east',
        name: 'Корпус 2 (Восточное крыло 14 эт)',
        type: 'residential',
        height: 42,
        floors: 14,
        color: '#475569',
        points: [
          { x: 0.60, y: 0.26 },
          { x: 0.86, y: 0.26 },
          { x: 0.86, y: 0.35 },
          { x: 0.60, y: 0.35 },
        ],
      },
      // Корпус над аркой (соединительная часть с открытым проёмом)
      {
        id: 'arch-portal-left',
        name: 'Левый пилон арки',
        type: 'residential',
        height: 45,
        floors: 15,
        color: '#334155',
        points: [
          { x: 0.40, y: 0.24 },
          { x: 0.46, y: 0.24 },
          { x: 0.46, y: 0.37 },
          { x: 0.40, y: 0.37 },
        ],
      },
      {
        id: 'arch-portal-right',
        name: 'Правый пилон арки',
        type: 'residential',
        height: 45,
        floors: 15,
        color: '#334155',
        points: [
          { x: 0.54, y: 0.24 },
          { x: 0.60, y: 0.24 },
          { x: 0.60, y: 0.37 },
          { x: 0.54, y: 0.37 },
        ],
      },
      // Западный боковой корпус
      {
        id: 'arch-flank-west',
        name: 'Корпус 3 (Боковой западный 10 эт)',
        type: 'residential',
        height: 30,
        floors: 10,
        color: '#475569',
        points: [
          { x: 0.14, y: 0.35 },
          { x: 0.22, y: 0.35 },
          { x: 0.22, y: 0.75 },
          { x: 0.14, y: 0.75 },
        ],
      },
      // Восточный боковой корпус
      {
        id: 'arch-flank-east',
        name: 'Корпус 4 (Боковой восточный 10 эт)',
        type: 'residential',
        height: 30,
        floors: 10,
        color: '#475569',
        points: [
          { x: 0.78, y: 0.35 },
          { x: 0.86, y: 0.35 },
          { x: 0.86, y: 0.75 },
          { x: 0.78, y: 0.75 },
        ],
      },
      // Дворовая площадка воркаут
      {
        id: 'arch-workout',
        name: 'Спортплощадка во дворе',
        type: 'amenity',
        height: 4.0,
        color: '#ec4899',
        porosity: 0.75,
        points: [
          { x: 0.38, y: 0.52 },
          { x: 0.62, y: 0.52 },
          { x: 0.62, y: 0.66 },
          { x: 0.38, y: 0.66 },
        ],
      },
      // Дефлектор-гаситель за аркой
      {
        id: 'arch-baffle',
        name: 'Ветрозащитная пергола-дефлектор',
        type: 'deflector',
        height: 4.5,
        color: '#38bdf8',
        porosity: 0.25,
        points: [
          { x: 0.44, y: 0.43 },
          { x: 0.56, y: 0.43 },
          { x: 0.56, y: 0.46 },
          { x: 0.44, y: 0.46 },
        ],
      },
    ],
  },

  // 4. ОТКРЫТАЯ КВАРТАЛЬНАЯ ЗАСТРОЙКА
  {
    id: 'preset_open_grid',
    name: 'Открытая квартальная застройка',
    nameRu: 'Шахматная строчная застройка (Expo / пр. Ұлы Дала)',
    category: 'linear',
    district: 'Есильский район (Expo Boulevard)',
    coords: [51.0924, 71.4187],
    description:
      'Современная комфортная европейская модель: смещенные корпуса средней этажности (7–12 этажей) с диагональной ориентацией относительно розы ветров и сквозными зелеными коридорами.',
    aerodynamicNotes:
      'Диагональное расположение зданий под углом 30–45° к господствующему юго-западному ветру исключает лобовое торможение и застойные зоны. Зеленые полосы елей равномерно гасят ветровые коридоры между домами.',
    windRisk: 'medium',
    defaultWind: {
      speed: 13,
      direction: 225,
    },
    buildings: [
      // Северо-западный корпус
      {
        id: 'open-b1',
        name: 'Корпус 1 (Северо-западный 10 эт)',
        type: 'residential',
        height: 30,
        floors: 10,
        color: '#475569',
        points: [
          { x: 0.16, y: 0.18 },
          { x: 0.44, y: 0.18 },
          { x: 0.44, y: 0.26 },
          { x: 0.16, y: 0.26 },
        ],
      },
      // Северо-восточный Г-образный блок
      {
        id: 'open-b2',
        name: 'Корпус 2 (Северо-восточный 12 эт)',
        type: 'residential',
        height: 36,
        floors: 12,
        color: '#334155',
        points: [
          { x: 0.58, y: 0.18 },
          { x: 0.86, y: 0.18 },
          { x: 0.86, y: 0.44 },
          { x: 0.78, y: 0.44 },
          { x: 0.78, y: 0.26 },
          { x: 0.58, y: 0.26 },
        ],
      },
      // Юго-западный корпус
      {
        id: 'open-b3',
        name: 'Корпус 3 (Юго-западный 9 эт)',
        type: 'residential',
        height: 27,
        floors: 9,
        color: '#475569',
        points: [
          { x: 0.16, y: 0.52 },
          { x: 0.44, y: 0.52 },
          { x: 0.44, y: 0.60 },
          { x: 0.16, y: 0.60 },
        ],
      },
      // Юго-восточный корпус
      {
        id: 'open-b4',
        name: 'Корпус 4 (Юго-восточный 9 эт)',
        type: 'residential',
        height: 27,
        floors: 9,
        color: '#475569',
        points: [
          { x: 0.54, y: 0.68 },
          { x: 0.82, y: 0.68 },
          { x: 0.82, y: 0.76 },
          { x: 0.54, y: 0.76 },
        ],
      },
      // Зеленый щит между корпусами 1 и 3
      {
        id: 'open-trees-1',
        name: 'Хвойный сквер (западный)',
        type: 'windbreak_trees',
        height: 12,
        color: '#22c55e',
        porosity: 0.55,
        points: [
          { x: 0.20, y: 0.36 },
          { x: 0.40, y: 0.36 },
          { x: 0.40, y: 0.42 },
          { x: 0.20, y: 0.42 },
        ],
      },
      // Зеленый щит на ветровой аллее
      {
        id: 'open-trees-2',
        name: 'Аллея елей ветрозащиты',
        type: 'windbreak_trees',
        height: 12,
        color: '#22c55e',
        porosity: 0.55,
        points: [
          { x: 0.48, y: 0.44 },
          { x: 0.68, y: 0.44 },
          { x: 0.68, y: 0.50 },
          { x: 0.48, y: 0.50 },
        ],
      },
      // Детская площадка в закрытом кармане корпуса 2
      {
        id: 'open-playground',
        name: 'Защищенный детский городок',
        type: 'amenity',
        height: 3.5,
        color: '#f59e0b',
        porosity: 0.85,
        points: [
          { x: 0.62, y: 0.30 },
          { x: 0.74, y: 0.30 },
          { x: 0.74, y: 0.42 },
          { x: 0.62, y: 0.42 },
        ],
      },
    ],
  },
];

// ==========================================
// GEOMETRY & MANIPULATION HELPER FUNCTIONS
// ==========================================

/**
 * Compute the bounding box arithmetic center of a set of polygon points
 */
export function getPolygonCenter(points: Point[]): Point {
  if (!points || points.length === 0) {
    return { x: 0.5, y: 0.5 };
  }
  let sumX = 0;
  let sumY = 0;
  for (const pt of points) {
    sumX += pt.x;
    sumY += pt.y;
  }
  return {
    x: sumX / points.length,
    y: sumY / points.length,
  };
}

/**
 * Rotate polygon points around a center point by a given angle in degrees
 */
export function rotatePoints(points: Point[], angleDeg: number, center?: Point): Point[] {
  if (angleDeg === 0) return points.map(p => ({ ...p }));

  const c = center || getPolygonCenter(points);
  const rad = (angleDeg * Math.PI) / 180;
  const cos = Math.cos(rad);
  const sin = Math.sin(rad);

  return points.map(pt => {
    const dx = pt.x - c.x;
    const dy = pt.y - c.y;
    return {
      x: Math.round((c.x + dx * cos - dy * sin) * 10000) / 10000,
      y: Math.round((c.y + dx * sin + dy * cos) * 10000) / 10000,
    };
  });
}

/**
 * Scale polygon points relative to a center point
 */
export function scalePoints(points: Point[], factor: number, center?: Point): Point[] {
  if (factor === 1) return points.map(p => ({ ...p }));

  const c = center || getPolygonCenter(points);
  return points.map(pt => ({
    x: Math.round((c.x + (pt.x - c.x) * factor) * 10000) / 10000,
    y: Math.round((c.y + (pt.y - c.y) * factor) * 10000) / 10000,
  }));
}

/**
 * Translate (move) polygon points by dx and dy
 */
export function translatePoints(points: Point[], dx: number, dy: number): Point[] {
  return points.map(pt => ({
    x: Math.round((pt.x + dx) * 10000) / 10000,
    y: Math.round((pt.y + dy) * 10000) / 10000,
  }));
}

/**
 * Clamp polygon coordinates to remain safely inside canvas bounds [0.01, 0.99]
 */
export function clampPointsToDomain(points: Point[], margin = 0.02): Point[] {
  return points.map(pt => ({
    x: Math.min(1 - margin, Math.max(margin, pt.x)),
    y: Math.min(1 - margin, Math.max(margin, pt.y)),
  }));
}

/**
 * Instantiate a new Building instance from a BuildingBlockTemplate at specified canvas coordinates
 */
export function instantiateBlock(
  template: BuildingBlockTemplate,
  canvasCenter: Point = { x: 0.5, y: 0.5 },
  options: {
    scale?: number;
    rotationDeg?: number;
    customName?: string;
    customFloors?: number;
    customColor?: string;
  } = {}
): Building {
  const scale = options.scale ?? 1.0;
  const rotationDeg = options.rotationDeg ?? 0;

  const widthSpan = (template.defaultScale?.width ?? 0.16) * scale;
  const heightSpan = (template.defaultScale?.height ?? 0.10) * scale;

  // Transform default normalized [0, 1] points centered at (0.5, 0.5) to canvas domain coordinates
  let worldPoints: Point[] = template.defaultPoints.map(pt => ({
    x: canvasCenter.x + (pt.x - 0.5) * widthSpan * 1.5,
    y: canvasCenter.y + (pt.y - 0.5) * heightSpan * 1.5,
  }));

  if (rotationDeg !== 0) {
    worldPoints = rotatePoints(worldPoints, rotationDeg, canvasCenter);
  }

  // Ensure points do not spill outside domain
  worldPoints = clampPointsToDomain(worldPoints);

  const floors = options.customFloors ?? template.defaultFloors ?? Math.round(template.defaultHeight / 3);
  const height = floors * 3;

  return {
    id: `block-${template.id}-${Date.now().toString(36)}-${Math.random().toString(36).substring(2, 6)}`,
    name: options.customName || template.name,
    type: template.type,
    points: worldPoints,
    height,
    floors,
    rotation: rotationDeg,
    porosity: template.porosity,
    color: options.customColor || template.color,
    category: template.category,
    templateId: template.id,
  };
}

/**
 * Duplicate an existing Building with a slight offset
 */
export function duplicateBuilding(building: Building, offset: Point = { x: 0.04, y: 0.04 }): Building {
  const newPoints = translatePoints(building.points, offset.x, offset.y);
  return {
    ...building,
    id: `${building.id}-dup-${Date.now().toString(36)}`,
    name: `${building.name} (Копия)`,
    points: clampPointsToDomain(newPoints),
  };
}

/**
 * Generate SVG <polygon points="..." /> coordinate string
 */
export function getSvgPolygonString(points: Point[], viewBoxWidth = 100, viewBoxHeight = 100): string {
  return points
    .map(p => `${(p.x * viewBoxWidth).toFixed(1)},${(p.y * viewBoxHeight).toFixed(1)}`)
    .join(' ');
}

/**
 * Generate SVG path data 'd="M x y L ... Z"'
 */
export function getSvgPathFromPoints(points: Point[], viewBoxWidth = 100, viewBoxHeight = 100): string {
  if (!points || points.length === 0) return '';
  const coords = points.map(p => `${(p.x * viewBoxWidth).toFixed(1)} ${(p.y * viewBoxHeight).toFixed(1)}`);
  return `M ${coords.join(' L ')} Z`;
}

/**
 * Scale polygon points along local building axes (Length / Width)
 */
export function scaleBuildingDimensions(
  points: Point[],
  scaleXFactor: number,
  scaleYFactor: number,
  rotationDeg = 0,
  center?: Point
): Point[] {
  const c = center || getPolygonCenter(points);
  // 1. Un-rotate to align with local axes
  const unrotated = rotatePoints(points, -rotationDeg, c);

  // 2. Scale along local X and Y relative to center
  const scaled = unrotated.map(pt => ({
    x: c.x + (pt.x - c.x) * scaleXFactor,
    y: c.y + (pt.y - c.y) * scaleYFactor,
  }));

  // 3. Re-rotate back
  const rerotated = rotatePoints(scaled, rotationDeg, c);
  return clampPointsToDomain(rerotated);
}

/**
 * Get building length and width in meters (assuming domain is ~300 meters)
 */
export function getBuildingDimensions(
  points: Point[],
  rotationDeg = 0
): { lengthMeters: number; widthMeters: number; spanX: number; spanY: number } {
  const c = getPolygonCenter(points);
  const unrotated = rotatePoints(points, -rotationDeg, c);
  const xs = unrotated.map(p => p.x);
  const ys = unrotated.map(p => p.y);
  const spanX = Math.max(0.02, Math.max(...xs) - Math.min(...xs));
  const spanY = Math.max(0.02, Math.max(...ys) - Math.min(...ys));

  const domainMeters = 300;
  const dimX = Math.round(spanX * domainMeters);
  const dimY = Math.round(spanY * domainMeters);

  return {
    lengthMeters: Math.max(dimX, dimY),
    widthMeters: Math.min(dimX, dimY),
    spanX,
    spanY,
  };
}

export interface SnapResult {
  snappedPoints: Point[];
  snappedDeltaX: number;
  snappedDeltaY: number;
  snapLines: { x1: number; y1: number; x2: number; y2: number }[];
  snapPoint?: Point;
  isSnapped: boolean;
}

/**
 * High-precision magnetic snap: locks vertices and walls flush together with 0 gap
 */
export function computeMagneticSnap(
  draggedPoints: Point[],
  otherBuildings: Building[],
  snapThresholdDomain = 0.025 // ~25px threshold
): SnapResult {
  let bestDx = 0;
  let bestDy = 0;
  let minDistance = snapThresholdDomain;
  let snapTargetPoint: Point | null = null;
  let snapSourcePoint: Point | null = null;
  const snapLines: { x1: number; y1: number; x2: number; y2: number }[] = [];

  // 1. Vertex-to-Vertex Snapping (Corners stick to corners)
  for (const pSrc of draggedPoints) {
    for (const other of otherBuildings) {
      if (!other.points) continue;
      for (const pDst of other.points) {
        const dx = pDst.x - pSrc.x;
        const dy = pDst.y - pSrc.y;
        const dist = Math.hypot(dx, dy);

        if (dist < minDistance) {
          minDistance = dist;
          bestDx = dx;
          bestDy = dy;
          snapSourcePoint = pSrc;
          snapTargetPoint = pDst;
        }
      }
    }
  }

  // 2. Vertex-to-Edge Snapping (Flush wall connection if no corner matched)
  if (!snapTargetPoint) {
    for (const pSrc of draggedPoints) {
      for (const other of otherBuildings) {
        if (!other.points || other.points.length < 2) continue;
        for (let i = 0; i < other.points.length; i++) {
          const a = other.points[i];
          const b = other.points[(i + 1) % other.points.length];

          const abx = b.x - a.x;
          const aby = b.y - a.y;
          const abLenSq = abx * abx + aby * aby;
          if (abLenSq === 0) continue;

          const t = Math.max(0, Math.min(1, ((pSrc.x - a.x) * abx + (pSrc.y - a.y) * aby) / abLenSq));
          const projX = a.x + t * abx;
          const projY = a.y + t * aby;
          const dist = Math.hypot(projX - pSrc.x, projY - pSrc.y);

          if (dist < minDistance) {
            minDistance = dist;
            bestDx = projX - pSrc.x;
            bestDy = projY - pSrc.y;
            snapSourcePoint = pSrc;
            snapTargetPoint = { x: projX, y: projY };
          }
        }
      }
    }
  }

  if (snapTargetPoint && snapSourcePoint) {
    const snapped = translatePoints(draggedPoints, bestDx, bestDy);
    snapLines.push({
      x1: snapSourcePoint.x + bestDx,
      y1: snapSourcePoint.y + bestDy,
      x2: snapTargetPoint.x,
      y2: snapTargetPoint.y,
    });
    return {
      snappedPoints: clampPointsToDomain(snapped),
      snappedDeltaX: bestDx,
      snappedDeltaY: bestDy,
      snapLines,
      snapPoint: snapTargetPoint,
      isSnapped: true,
    };
  }

  return {
    snappedPoints: draggedPoints,
    snappedDeltaX: 0,
    snappedDeltaY: 0,
    snapLines: [],
    isSnapped: false,
  };
}
