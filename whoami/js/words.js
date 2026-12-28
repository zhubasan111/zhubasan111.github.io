(function (global) {
  const Blindspot = (global.Blindspot = global.Blindspot || {});

  // Rich bilingual word packs with semantic attributes & aliases so both English
  // and Chinese players get accurate exact-match checking and smart simulated bots.
  const HKSS_RAW_WORDS = [
    "假骑士", "格鲁兹之母", "复仇蝇之王", "大型苔藓冲锋者", "水晶守卫", "吸虫之母", "粪虫防御者", "灵魂大师",
    "灵魂战士", "收藏家", "诺斯克", "螳螂领主", "叛徒领主", "奥波路波", "乌姆", "守望者骑士团",
    "守护者大黄蜂", "残破容器", "空洞骑士", "辐光", "剧团团长格林", "蜂巢骑士", "骨钉兄弟奥罗与马托", "绘画大师席奥",
    "伟大骨钉贤者斯莱", "胡长老", "加利安", "戈布", "马科斯", "马尔穆", "无眼", "泽若",
    "岗哨大黄蜂", "暴怒守卫", "战斗姐妹", "有翼诺斯克", "纯粹容器", "无上辐光", "失败冠军", "灵魂暴君",
    "灰色王子左特", "白色防御者", "梦魇之王格林", "华丽躯壳", "苍白潜伏者", "任性的指南针", "蜂群集结", "坚硬外壳",
    "灵魂捕手", "萨满之石", "噬魂者", "冲刺大师", "飞毛腿", "幼虫之歌", "蜕变挽歌", "易碎心脏",
    "坚固心脏", "易碎贪婪", "坚固贪婪", "易碎力量", "坚固力量", "法术扭曲者", "稳定之体", "沉重之击",
    "快速劈砍", "修长之钉", "骄傲印记", "亡者之怒", "苦痛荆棘", "巴德尔之壳", "吸虫之巢", "防御者纹章",
    "发光子宫", "快速凝聚", "深度凝聚", "生命血之心", "生命血核心", "乔尼的祝福", "蜂巢之血", "蘑菇孢子",
    "锋利之影", "乌恩之型", "骨钉大师的荣耀", "编织者之歌", "舞梦者", "格林之子", "无忧旋律", "国王之魂",
    "虚空之心", "复仇之魂", "荒芜俯冲", "嚎叫幽灵", "暗影之魂", "黑暗降临", "深渊尖啸", "蛾翼披风",
    "螳螂爪", "水晶之心", "帝王之翼", "伊思玛的眼泪", "暗影披风", "世界感知", "梦之钉", "梦之门",
    "强力劈砍", "冲刺劈砍", "旋风劈砍", "简单钥匙（洞）", "典雅的钥匙", "爱之钥", "店主的钥匙", "城市纹章",
    "王之印记", "电车通行证", "光蝇灯笼", "娇嫩的花", "神明调谐器", "面具碎片", "容器碎片", "护符槽",
    "萨鲁巴的祝福", "苍白矿石", "腐臭蛋", "漫游者日记", "圣巢印章", "国王神像", "神秘蛋（洞）", "幼虫",
    "温泉", "灵魂图腾", "低语之根", "束缚封印", "虚空神像", "风化面具", "呼啸悬崖", "徳特茅斯",
    "遗忘十字路", "苍绿之径", "雾之峡谷", "真菌荒地", "泪水之城", "水晶山峰", "安息之地", "皇家水道",
    "古老盘地", "王国边缘", "王后花园", "深邃巢穴", "蜂巢", "国王山道", "乔尼的长眠处", "祖先山丘",
    "黑卵圣殿", "乌恩之湖", "石之庇护所", "长满植物的山丘", "教师档案馆", "王后驿站", "螳螂村", "灵魂圣所",
    "守望者的尖塔", "欢乐之屋", "国王驿站", "爱之塔", "结晶山丘", "圣巢之冠", "蓝湖", "灵魂沼地",
    "垃圾坑", "伊斯玛的树林", "宫殿广场", "深渊（洞）", "白色宫殿", "愚人斗兽场", "遗弃外壳", "废弃电车轨道",
    "野兽巢穴", "忏悔师吉吉", "伊塞尔达", "食腿者", "小愚人", "米莉贝利", "钉子匠", "文物搜寻者里姆",
    "萨鲁巴", "斯莱（商人）", "钢铁之魂吉恩", "老鹿角虫", "图克", "骨钉大师马托（师父）", "骨钉大师奥罗（师父）", "骨钉大师席奥（师父）",
    "阿布", "柯尼法", "奎若", "提索", "伟大的左特", "布蕾塔", "教师莫诺蒙", "守望者卢瑞恩",
    "野兽赫拉", "灰色哀悼者", "先知", "虫爷爷", "巴冬", "遥远村庄的虚伪者", "虫长者", "永恒的艾米丽塔",
    "面具制作师", "助产士", "苔藓预言家", "米拉", "维修虫", "蜗牛萨满", "苍白之王", "乌恩",
    "白色夫人", "维洛", "布鲁姆", "迪万", "明子", "吸虫隐士", "复仇蝇", "提克提克",
    "小爬虫", "巴德尔", "躯壳守卫", "格鲁兹", "阿司匹德猎手", "阿司匹德之母", "苔藓爬虫", "捕蠢草",
    "阿鲁巴", "面具鸟", "带电光蝇", "乌玛", "欧玛", "斯孢格", "螳螂青年", "螳螂战士",
    "蘑菇巨怪", "灵魂扭曲者", "躯壳哨兵", "有翼哨兵", "水晶爬虫", "水晶猎手", "躯壳矿工", "埋葬躯壳",
    "大型躯壳哨兵", "爆肚蝠", "翻身怪", "吸虫怪", "呼噗", "毛鲁克", "小型毛里克", "感染气球",
    "跳虫", "大跳虫", "原始阿斯匹德", "肥波", "杜兰多", "螳螂佩特拉", "螳螂叛徒", "鲁多",
    "刻尘者", "潜行信徒", "加皮德", "戈姆", "蜂巢士兵", "小蜜蜂", "蜂巢守卫", "蜂巢躯壳",
    "光籽", "生命籽", "钟道兽", "噬钟者", "育母", "机枢舞者", "腐囊之父", "壳王卡汗",
    "“失格大厨”卢戈利", "炽焰之父", "原罪者", "监工兄弟西格尼斯 & 格隆", "第四圣咏团", "加蒙德 & 扎扎", "苍白之母", "巨型螺蝇",
    "伟大的格洛", "被放逐的格尔", "蕾丝", "末代裁决者", "荒沼翼主", "苔藓之母", "尼莱斯", "苍白苜鹿",
    "幽影", "针姬", "生质异化的赞戈", "残暴的兽蝇", "次席戍卫", "沙克拉", "圣所守卫者赛斯", "碎裂者修女",
    "“斯卡尔歌后”卡梅莉塔", "骷髅暴君", "散茧魂渊", "特罗比奥", "伏特维姆", "边陲守望者", "黑寡妇", "三叶草舞者",
    "失心加蒙德", "失心蕾丝", "狂暴的螺蝇", "痛苦的特罗比奥", "直针", "三重镖", "蛰刺碎片", "钉刺",
    "长针", "弧爪", "曲镰", "投掷环", "爆燃囊", "螺切刃", "丝弹", "掘洞钻",
    "机轮刃", "齿轮蜂", "念珠炮", "电枢球", "燧石板", "陷阱设置器", "跳蚤秘酿", "生质液瓶",
    "德鲁伊之眼", "德鲁伊双瞳", "熔岩钟", "护佑钟", "花芯囊", "碎面甲", "多重缚丝器", "织光仪",
    "锯齿环", "注丝套针", "储丝延展器", "储备缚丝", "爪镜", "双生爪镜", "记忆晶石", "撬赃钩",
    "伏特丝", "速射索", "净界花环", "长爪", "灵火提灯", "蚤母卵", "针徽", "罗盘",
    "碎壳坠", "磁石胸针", "负重环带", "棘刺手环", "亡虫囊", "磁石骰", "迅捷脊锁", "登极握爪",
    "蛛丝弦", "丝速脚环", "窃者印记", "丝之矛", "灵丝风暴", "十字绣", "丝刃镖", "符文之怒",
    "苍白之爪", "流浪者披风", "幻羽披风", "生质液腺", "永绽花", "疾风步", "蛛攀术", "织忆弦针",
    "飞针冲刺", "灵丝升腾", "风灵谣", "蓄力斩（丝）", "面甲残片", "灵丝轴碎片", "忆境纪念盒", "制造金属",
    "苍白油", "骨卷轴", "织者雕像", "圣咏诫律", "符文竖琴", "圣咏音筒", "神秘蛋（丝）", "苔莓",
    "朝圣者披肩", "棘刺芯", "燧晶", "王冠碎片", "兽角碎片", "花芯", "破毛皮", "银光铃铛",
    "淤秽蟑螂内脏", "精制刺针", "圣咏外衣", "苔莓浓汤", "陈年蜜露", "硬壳果", "腌淤秽蛆", "送货虫的熏肉",
    "女王之卵", "液状漆", "育母之眼", "草娃娃", "潜钟钥匙", "白愈钥匙", "医师钥匙", "叛教之钥",
    "钟居钥匙", "建筑师钥匙", "腐囊召唤令", "骸底镇", "髓骨洞窟", "深坞", "远野", "灰沼",
    "钟心镇", "甲木林", "蚀阶", "罪途", "圣堡工厂", "圣堡", "罪石牢狱", "摇篮圣所",
    "沙噬虫道", "费耶山", "腐殖渠", "腐汁泽", "猎者小径", "卡拉卡沙川", "翠庭", "深渊（丝）",
    "阿特拉织巢", "赤红忆境", "苔穴", "苔栖乡", "骸冢", "朝圣者憩所", "中途酒馆", "腐囊虫泽",
    "巨扉圣门", "废弃管风琴", "大熔釜", "火灵竹丛", "白愈厅", "圣咏殿", "圣堡汤殿", "高庭",
    "大议厅", "机枢核心", "忆廊", "圣歌盟地", "剧台", "圣堡钟道", "低语书库", "冰晶脉窟",
    "蚤托邦", "腐安乡", "电荷巢穴", "珊瑚尖塔", "克雷吉", "熔炉之女", "芙蕾", "格林德尔",
    "朱比拉娜", "克拉特", "洛迪", "幸运儿兰布尔", "莫特", "白斑斯卡尔", "佩珀", "针匠普林尼",
    "寻宝者拾荒奇", "斯堤克斯", "蒂普 & 皮尔", "第十二席建筑师", "书库管理员卡迪尼乌斯", "沃葛", "吉莉", "绿王子",
    "格莉什琴", "皮尔比", "谢尔玛", "炼金术士奇洛托", "看守者", "克鲁尔 & 班金", "跳蚤首领穆什卡", "灰蕨",
    "女猎手", "忠诚的梅尔格温", "苔藓德鲁伊", "努努", "织女虫", "飞毛腿斯威夫特", "雅纳碧", "巴洛",
    "钟之隐者", "教堂侍女", "指挥家巴拉多尔", "伊娃", "幻羽煌蛾", "维修师弗利克", "洛姆", "面甲匠",
    "帕沃", "渔夫里德", "刺铠虫", "狂躁刃尾蜂", "硬骨跳跃者", "焦油螨", "卷球幼虫", "犀角掘地兽",
    "苔蚀朝圣者", "念珠朝圣者", "念珠窃贼", "燧焰飞工", "斯卡尔追猎者", "斯卡尔禁卫", "螨母", "残丝耙工",
    "焚身信徒", "高囊虫", "矮囊虫", "沼蛆", "淤秽蟑螂", "丝魂", "酸涎飞蚋", "斯提金猎手",
    "巴纳克", "腐殖吮吸者", "渔夫", "幻形花虻", "披钟绒甲虫", "法利德跳蛛", "裁决者", "掷面虫",
    "帷螨", "圣厂投掷者", "圣咏钟卫", "簧片战士", "精英簧片战士", "圣咏锤手", "丝偶侍女", "圣咏大臣",
    "圣咏指挥", "残丝空壳", "殡葬师", "机枢工匠", "机枢咏者", "机枢戍卫", "渊喉巨兽",
  ];

  function buildHkssWords(list) {
    const baseCounts = new Map();
    for (const w of list) {
      const base = w.replace(/（[^）]*）/g, "").trim();
      baseCounts.set(base, (baseCounts.get(base) || 0) + 1);
    }
    return list.map((w) => {
      const aliases = [w];
      const base = w.replace(/（[^）]*）/g, "").trim();
      if (base && base !== w && baseCounts.get(base) === 1) aliases.push(base);
      return { word: { en: w, zh: w }, aliases, emoji: "", traits: {} };
    });
  }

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
    hkss: {
      id: 'hkss',
      name: { en: 'HK & SS (Hollow Knight & Silksong)', zh: '空洞骑士 & 丝之歌 (HK&SS)' },
      description: {
        en: '567 bosses, NPCs, charms, tools, items, and areas from Hollow Knight & Silksong.',
        zh: '收录《空洞骑士》与《丝之歌》共 567 个 Boss、NPC、护符、工具、道具与地点词条。',
      },
      words: buildHkssWords(HKSS_RAW_WORDS),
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
