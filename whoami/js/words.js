(function (global) {
  const Blindspot = (global.Blindspot = global.Blindspot || {});

  // Rich bilingual word packs with semantic attributes & aliases so both English
  // and Chinese players get accurate exact-match checking and smart simulated bots.
  const WORD_PACKS = {
    mixed: {
      id: 'mixed',
      name: { en: 'Classic Mix', zh: '经典混合' },
      description: {
        en: 'A balanced mix of animals, objects, foods, and landmarks.',
        zh: '融合动物、日常物品、美食饮品与世界地标的均衡词库。',
      },
      words: null,
    },
    animals: {
      id: 'animals',
      name: { en: 'Animals', zh: '动物世界' },
      description: {
        en: 'Creatures from oceans, skies, jungles, and homes.',
        zh: '来自海洋、天空、丛林与家庭的常见动物。',
      },
      words: [
        { word: { en: 'Penguin', zh: '企鹅' }, aliases: ['penguin', '企鹅'], emoji: '🐧', traits: { alive: true, animal: true, flies: false, water: true, mammal: false, pet: false, big: false, cold: true, edible: false, manmade: false } },
        { word: { en: 'Octopus', zh: '章鱼' }, aliases: ['octopus', '章鱼', '八爪鱼'], emoji: '🐙', traits: { alive: true, animal: true, flies: false, water: true, mammal: false, pet: false, big: false, cold: false, edible: true, manmade: false } },
        { word: { en: 'Giraffe', zh: '长颈鹿' }, aliases: ['giraffe', '长颈鹿'], emoji: '🦒', traits: { alive: true, animal: true, flies: false, water: false, mammal: true, pet: false, big: true, cold: false, edible: false, manmade: false } },
        { word: { en: 'Flamingo', zh: '火烈鸟' }, aliases: ['flamingo', '火烈鸟'], emoji: '🦩', traits: { alive: true, animal: true, flies: true, water: true, mammal: false, pet: false, big: false, cold: false, edible: false, manmade: false } },
        { word: { en: 'Golden Retriever', zh: '金毛犬' }, aliases: ['golden retriever', '金毛', '金毛犬', '金毛寻回犬'], emoji: '🐕', traits: { alive: true, animal: true, flies: false, water: false, mammal: true, pet: true, big: false, cold: false, edible: false, manmade: false } },
        { word: { en: 'Chameleon', zh: '变色龙' }, aliases: ['chameleon', '变色龙'], emoji: '🦎', traits: { alive: true, animal: true, flies: false, water: false, mammal: false, pet: true, big: false, cold: false, edible: false, manmade: false } },
        { word: { en: 'Blue Whale', zh: '蓝鲸' }, aliases: ['blue whale', '蓝鲸', '鲸鱼'], emoji: '🐋', traits: { alive: true, animal: true, flies: false, water: true, mammal: true, pet: false, big: true, cold: true, edible: false, manmade: false } },
        { word: { en: 'Honeybee', zh: '蜜蜂' }, aliases: ['honeybee', 'bee', '蜜蜂'], emoji: '🐝', traits: { alive: true, animal: true, flies: true, water: false, mammal: false, pet: false, big: false, cold: false, edible: false, manmade: false } },
        { word: { en: 'Red Panda', zh: '小熊猫' }, aliases: ['red panda', '小熊猫', '红熊猫'], emoji: '🦝', traits: { alive: true, animal: true, flies: false, water: false, mammal: true, pet: false, big: false, cold: true, edible: false, manmade: false } },
        { word: { en: 'Hedgehog', zh: '刺猬' }, aliases: ['hedgehog', '刺猬'], emoji: '🦔', traits: { alive: true, animal: true, flies: false, water: false, mammal: true, pet: true, big: false, cold: false, edible: false, manmade: false } },
      ],
    },
    objects: {
      id: 'objects',
      name: { en: 'Everyday Objects', zh: '日常物品' },
      description: {
        en: 'Things you find around the house, city, or backpack.',
        zh: '家里、街头或背包里常见的生活物品。',
      },
      words: [
        { word: { en: 'Umbrella', zh: '雨伞' }, aliases: ['umbrella', '雨伞', '伞'], emoji: '☂️', traits: { alive: false, animal: false, flies: false, water: true, electric: false, handheld: true, big: false, edible: false, manmade: true, indoor: false } },
        { word: { en: 'Compass', zh: '指南针' }, aliases: ['compass', '指南针', '罗盘'], emoji: '🧭', traits: { alive: false, animal: false, flies: false, water: false, electric: false, handheld: true, big: false, edible: false, manmade: true, indoor: false } },
        { word: { en: 'Electric Guitar', zh: '电吉他' }, aliases: ['electric guitar', '电吉他', '吉他'], emoji: '🎸', traits: { alive: false, animal: false, flies: false, water: false, electric: true, handheld: true, big: false, edible: false, manmade: true, indoor: true } },
        { word: { en: 'Telescope', zh: '望远镜' }, aliases: ['telescope', '望远镜', '天文望远镜'], emoji: '🔭', traits: { alive: false, animal: false, flies: false, water: false, electric: false, handheld: false, big: false, edible: false, manmade: true, indoor: false } },
        { word: { en: 'Espresso Machine', zh: '咖啡机' }, aliases: ['espresso machine', 'coffee machine', '咖啡机', '意式咖啡机'], emoji: '☕', traits: { alive: false, animal: false, flies: false, water: true, electric: true, handheld: false, big: false, edible: false, manmade: true, indoor: true } },
        { word: { en: 'Hourglass', zh: '沙漏' }, aliases: ['hourglass', '沙漏'], emoji: '⏳', traits: { alive: false, animal: false, flies: false, water: false, electric: false, handheld: true, big: false, edible: false, manmade: true, indoor: true } },
        { word: { en: 'Skateboard', zh: '滑板' }, aliases: ['skateboard', '滑板'], emoji: '🛹', traits: { alive: false, animal: false, flies: false, water: false, electric: false, handheld: false, big: false, edible: false, manmade: true, indoor: false } },
        { word: { en: 'Headphones', zh: '头戴式耳机' }, aliases: ['headphones', '耳机', '头戴式耳机', '头戴耳机'], emoji: '🎧', traits: { alive: false, animal: false, flies: false, water: false, electric: true, handheld: true, big: false, edible: false, manmade: true, indoor: true } },
        { word: { en: 'Typewriter', zh: '打字机' }, aliases: ['typewriter', '打字机'], emoji: '⌨️', traits: { alive: false, animal: false, flies: false, water: false, electric: false, handheld: false, big: false, edible: false, manmade: true, indoor: true } },
        { word: { en: 'Hot Air Balloon', zh: '热气球' }, aliases: ['hot air balloon', '热气球'], emoji: '🎈', traits: { alive: false, animal: false, flies: true, water: false, electric: false, handheld: false, big: true, edible: false, manmade: true, indoor: false } },
      ],
    },
    food: {
      id: 'food',
      name: { en: 'Food & Drink', zh: '美食饮品' },
      description: {
        en: 'Dishes, snacks, fruits, and desserts from around the world.',
        zh: '来自世界各地的美食、小吃、水果与甜点。',
      },
      words: [
        { word: { en: 'Croissant', zh: '可颂' }, aliases: ['croissant', '可颂', '牛角包', '羊角包', '可颂面包'], emoji: '🥐', traits: { alive: false, edible: true, sweet: true, hot: true, fruit: false, manmade: true, handheld: true, big: false } },
        { word: { en: 'Avocado', zh: '牛油果' }, aliases: ['avocado', '牛油果', '鳄梨'], emoji: '🥑', traits: { alive: false, edible: true, sweet: false, hot: false, fruit: true, manmade: false, handheld: true, big: false } },
        { word: { en: 'Ramen', zh: '拉面' }, aliases: ['ramen', '拉面', '日式拉面'], emoji: '🍜', traits: { alive: false, edible: true, sweet: false, hot: true, fruit: false, manmade: true, handheld: false, big: false } },
        { word: { en: 'Tiramisu', zh: '提拉米苏' }, aliases: ['tiramisu', '提拉米苏'], emoji: '🍰', traits: { alive: false, edible: true, sweet: true, hot: false, fruit: false, manmade: true, handheld: false, big: false } },
        { word: { en: 'Pineapple', zh: '菠萝' }, aliases: ['pineapple', '菠萝', '凤梨'], emoji: '🍍', traits: { alive: false, edible: true, sweet: true, hot: false, fruit: true, manmade: false, handheld: true, big: false } },
        { word: { en: 'Sushi Roll', zh: '寿司卷' }, aliases: ['sushi roll', 'sushi', '寿司', '寿司卷'], emoji: '🍣', traits: { alive: false, edible: true, sweet: false, hot: false, fruit: false, manmade: true, handheld: true, big: false } },
        { word: { en: 'Pretzel', zh: '碱水结' }, aliases: ['pretzel', '碱水结', '蝴蝶脆饼', '椒盐卷饼'], emoji: '🥨', traits: { alive: false, edible: true, sweet: false, hot: true, fruit: false, manmade: true, handheld: true, big: false } },
        { word: { en: 'Matcha Latte', zh: '抹茶拿铁' }, aliases: ['matcha latte', '抹茶拿铁', '抹茶'], emoji: '🍵', traits: { alive: false, edible: true, sweet: true, hot: true, fruit: false, manmade: true, handheld: true, big: false } },
        { word: { en: 'Watermelon', zh: '西瓜' }, aliases: ['watermelon', '西瓜'], emoji: '🍉', traits: { alive: false, edible: true, sweet: true, hot: false, fruit: true, manmade: false, handheld: false, big: false } },
        { word: { en: 'Taco', zh: '墨西哥卷饼' }, aliases: ['taco', '塔可', '墨西哥卷饼', '墨西哥玉米卷'], emoji: '🌮', traits: { alive: false, edible: true, sweet: false, hot: true, fruit: false, manmade: true, handheld: true, big: false } },
      ],
    },
    places: {
      id: 'places',
      name: { en: 'Places & Landmarks', zh: '地标与地点' },
      description: {
        en: 'Iconic wonders, cities, and natural marvels.',
        zh: '世界著名的奇观、城市与自然景观。',
      },
      words: [
        { word: { en: 'Eiffel Tower', zh: '埃菲尔铁塔' }, aliases: ['eiffel tower', '埃菲尔铁塔', '巴黎铁塔', '铁塔'], emoji: '🗼', traits: { alive: false, place: true, manmade: true, big: true, water: false, cold: false, edible: false } },
        { word: { en: 'Mount Fuji', zh: '富士山' }, aliases: ['mount fuji', 'mt fuji', '富士山'], emoji: '🗻', traits: { alive: false, place: true, manmade: false, big: true, water: false, cold: true, edible: false } },
        { word: { en: 'Great Barrier Reef', zh: '大堡礁' }, aliases: ['great barrier reef', '大堡礁'], emoji: '🪸', traits: { alive: true, place: true, manmade: false, big: true, water: true, cold: false, edible: false } },
        { word: { en: 'Colosseum', zh: '罗马斗兽场' }, aliases: ['colosseum', '罗马斗兽场', '斗兽场'], emoji: '🏛️', traits: { alive: false, place: true, manmade: true, big: true, water: false, cold: false, edible: false } },
        { word: { en: 'Sahara Desert', zh: '撒哈拉沙漠' }, aliases: ['sahara desert', 'sahara', '撒哈拉沙漠', '撒哈拉'], emoji: '🏜️', traits: { alive: false, place: true, manmade: false, big: true, water: false, cold: false, edible: false } },
        { word: { en: 'Golden Gate Bridge', zh: '金门大桥' }, aliases: ['golden gate bridge', '金门大桥'], emoji: '🌉', traits: { alive: false, place: true, manmade: true, big: true, water: true, cold: false, edible: false } },
        { word: { en: 'Machu Picchu', zh: '马丘比丘' }, aliases: ['machu picchu', '马丘比丘'], emoji: '⛰️', traits: { alive: false, place: true, manmade: true, big: true, water: false, cold: true, edible: false } },
        { word: { en: 'Venice', zh: '威尼斯' }, aliases: ['venice', '威尼斯'], emoji: '🚤', traits: { alive: false, place: true, manmade: true, big: true, water: true, cold: false, edible: false } },
      ],
    },
  };

  function getPackWords(packId) {
    if (packId === 'mixed' || !WORD_PACKS[packId]) {
      return [
        ...WORD_PACKS.animals.words,
        ...WORD_PACKS.objects.words,
        ...WORD_PACKS.food.words,
        ...WORD_PACKS.places.words,
      ];
    }
    return WORD_PACKS[packId].words.slice();
  }

  function getWordLabel(wordObj, lang) {
    if (!wordObj) return '';
    return Blindspot.I18N.pickText(wordObj.word, lang);
  }

  const BOT_QUESTIONS = [
    { text: { en: 'Is it a living thing?', zh: '它是活的生物吗？' }, trait: 'alive' },
    { text: { en: 'Is it man-made?', zh: '它是人造的吗？' }, trait: 'manmade' },
    { text: { en: 'Can you eat it?', zh: '它是可以吃的食物吗？' }, trait: 'edible' },
    { text: { en: 'Is it larger than a car?', zh: '它比汽车大吗？' }, trait: 'big' },
    { text: { en: 'Does it live in water?', zh: '它生活在水里吗？' }, trait: 'water' },
    { text: { en: 'Is it an animal?', zh: '它是一种动物吗？' }, trait: 'animal' },
    { text: { en: 'Can it fly?', zh: '它会飞吗？' }, trait: 'flies' },
    { text: { en: 'Can you easily hold it in one hand?', zh: '能用一只手轻松拿起来吗？' }, trait: 'handheld' },
    { text: { en: 'Does it use electricity?', zh: '它需要用电吗？' }, trait: 'electric' },
    { text: { en: 'Is it a famous landmark?', zh: '它是一个著名地标吗？' }, trait: 'place' },
    { text: { en: 'Is it usually sweet?', zh: '它通常是甜的吗？' }, trait: 'sweet' },
    { text: { en: 'Is it typically served hot?', zh: '它通常是热着吃的吗？' }, trait: 'hot' },
    { text: { en: 'Is it associated with cold weather?', zh: '它和寒冷天气有关吗？' }, trait: 'cold' },
    { text: { en: 'Is it a mammal?', zh: '它是哺乳动物吗？' }, trait: 'mammal' },
  ];

  function detectQuestionViolation(questionText) {
    const raw = (typeof questionText === 'string'
      ? questionText
      : Blindspot.I18N.pickText(questionText)
    ).trim();
    if (raw.length < 2) return null;
    if (/\bor\b/i.test(raw) || /(还是|或者|或是|抑或|或(?!许))/.test(raw)) {
      return 'or';
    }
    if (
      /字数|几个字|多少字|笔画|偏旁|部首|拼音|声调|包含.{0,4}字|带有.{0,4}字|有.{0,2}这个字|第[一二三四五六七八九1-9]个字|字母|首字母/i.test(raw) ||
      /\b(letters?|syllables?|starts?\s+with|ends?\s+with|spelled|spelling|word\s+length|how\s+many\s+characters?)\b/i.test(raw)
    ) {
      return 'meta';
    }
    if (
      /^(what|who|where|when|why|how\s+many|how\s+much|which)\b/i.test(raw) ||
      /(什么|哪里|哪儿|哪个|哪位|多少|几个|怎么|为何|为什么|何时)/.test(raw)
    ) {
      return 'non_binary';
    }
    return null;
  }

  // Bilingual keyword heuristics so bots answer both English and Chinese questions sensibly
  function inferBotAnswer(questionText, wordObj) {
    if (detectQuestionViolation(questionText)) {
      return 'violation';
    }
    const q = (typeof questionText === 'string'
      ? questionText
      : Blindspot.I18N.pickText(questionText)
    ).toLowerCase();
    const traits = (wordObj && wordObj.traits) || {};

    const checks = [
      { re: /\b(alive|living|breathe|organism)\b|活的|生物|生命|呼吸/, trait: 'alive' },
      { re: /\b(animal|creature|beast|wildlife|species)\b|动物|野兽|野生/, trait: 'animal' },
      { re: /\b(fly|flies|flying|wings|airborne|sky)\b|会飞|能飞|飞行|翅膀|天空/, trait: 'flies' },
      { re: /\b(water|ocean|sea|swim|wet|rain|aquatic|river)\b|水|海洋|海里|游泳|下雨|雨|河/, trait: 'water' },
      { re: /\b(mammal|fur|warm[- ]blooded)\b|哺乳|毛发|恒温/, trait: 'mammal' },
      { re: /\b(pet|domesticated|house pet)\b|宠物|家养/, trait: 'pet' },
      { re: /\b(big|large|huge|giant|bigger than|larger than|tall|massive)\b|比汽车大|比房子|很大|巨大|庞大/, trait: 'big' },
      { re: /\b(small|tiny|fit in|hand|pocket|backpack|carry|hold)\b|单手|手里|口袋|背包|随身|拿起来|很小/, trait: 'handheld' },
      { re: /\b(eat|edible|food|drink|dish|snack|taste|meal|consume)\b|能吃|可以吃|能喝|食物|美食|吃的|喝的|零食|菜|早餐/, trait: 'edible' },
      { re: /\b(sweet|dessert|sugar|sugary)\b|甜|甜点|糖/, trait: 'sweet' },
      { re: /\b(hot|warm|cooked|baked)\b|热的|滚烫|烤|煮/, trait: 'hot' },
      { re: /\b(fruit|plant|grow on|tree)\b|水果|植物|树上/, trait: 'fruit' },
      { re: /\b(man[- ]?made|human[- ]?made|invented|manufactured|built|made by humans|object|tool|machine)\b|人造|人工|发明|制造|工具|机器|物品/, trait: 'manmade' },
      { re: /\b(electric|electricity|battery|plug|power|electronic|plugged)\b|用电|电力|电子|插电|电池/, trait: 'electric' },
      { re: /\b(place|landmark|location|city|country|building|monument|visit|travel)\b|地点|地标|地方|建筑|城市|国家|景点|旅游|欧洲/, trait: 'place' },
      { re: /\b(cold|snow|ice|winter|arctic|freezing)\b|寒冷|冰|雪|冬天|极地|南极/, trait: 'cold' },
      { re: /\b(indoor|inside|home|house|room)\b|室内|家里|房间/, trait: 'indoor' },
    ];

    for (const c of checks) {
      if (c.re.test(q)) {
        if (typeof traits[c.trait] === 'boolean') {
          return traits[c.trait] ? 'yes' : 'no';
        }
      }
    }

    let hash = 0;
    const key = q + '|' + getWordLabel(wordObj, 'en');
    for (let i = 0; i < key.length; i++) {
      hash = (hash * 31 + key.charCodeAt(i)) >>> 0;
    }
    const r = hash % 10;
    if (r < 4) return 'unsure';
    if (r < 7) return 'no';
    return 'yes';
  }

  Blindspot.WORD_PACKS = WORD_PACKS;
  Blindspot.BOT_QUESTIONS = BOT_QUESTIONS;
  Blindspot.getPackWords = getPackWords;
  Blindspot.getWordLabel = getWordLabel;
  Blindspot.detectQuestionViolation = detectQuestionViolation;
  Blindspot.inferBotAnswer = inferBotAnswer;
})(window);
