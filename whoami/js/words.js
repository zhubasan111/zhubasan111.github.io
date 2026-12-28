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

  const STS2_RAW_WORDS = [
    "一心化万", "七星", "万向斩", "万物一心", "上勾拳", "下去！", "下砸", "不死",
    "不谐合曲", "与我一战！", "中和", "中子护盾", "串刺", "主宰", "书页风暴", "乱战",
    "亡灵精通", "亡魂牵引", "交锋", "亮剑", "人工合成", "仆从俯冲", "仆从打击", "仆从捐躯",
    "休眠", "传承之锤", "伤口", "伽马爆破", "何人僭越", "余像", "余烬", "你好世界",
    "侧步", "信号增强", "倒数计时", "倒映", "债务", "倾泻", "偏差认知", "偏折",
    "充电", "先制打击", "光子切割", "光束射线", "光谱偏移", "全息影像", "全身撞击", "共鸣",
    "内存清理", "内核加速", "冰之长枪", "冰寒", "冰川", "冰雹风暴", "冲刺", "冲锋！！",
    "决胜一击", "冷光", "冷却剂", "冷静头脑", "净化", "准备时间", "凋萎", "凌虐",
    "凡庸", "凶恶", "出击", "击倒", "击掌", "刀刃之舞", "刀刃交响曲", "刀刃陷阱",
    "刀扇", "分离", "切割", "切断", "创世之柱", "创世纪", "创造性AI", "刮削",
    "刺杀", "刺破帷幕", "剑圣", "剑柄打击", "剥夺", "劫掠", "劫难", "势不可当",
    "勒紧", "匕首雨", "化废为宝", "午夜", "华丽收场", "协同配合", "厄运之衣", "压制",
    "压扁", "压缩", "原始力量", "友谊", "双倍能量", "双打组合", "双持", "双重打击",
    "双重释放", "发现", "取回", "受伤", "吊杀", "同步", "后空翻", "君权自授",
    "君王之剑", "吞噬暗影", "吞噬生命", "启动流程", "吸引仇恨", "吹哨", "呼唤", "命运同担",
    "咕嘟冒泡", "响指", "哨卫模式", "唤起", "啄击", "四重释放", "回响形态", "回响斩击",
    "地形改造", "地狱之刃", "地狱狂徒", "均衡", "坚定不移", "坚毅", "坚韧之环", "坟冢爆射",
    "埋葬", "堆栈", "增生", "墨之刃", "壁垒", "声东击西", "多尼斯异鸟蛋", "多重释放",
    "夜魇", "大奖", "大爆炸", "大限已至", "天穹之力", "天选", "天际钻头", "太阳打击",
    "头槌", "夹击", "契约终结", "女妖之嚎", "好勇斗狠", "如此甚好", "妙计", "子弹时间",
    "子程序", "孢子心灵", "孤注一掷", "宇宙冷漠", "守墓人", "守护者", "完美打击", "富足",
    "寒流", "封印王座", "小刀", "尖啸", "岩石铠甲", "岿然不动", "崇拜", "巨像",
    "巨石", "巨镰", "巩固", "希望灯塔", "带毒刺击", "幻影之刃", "幻景", "幽冥之界",
    "幽魂形态", "应急按钮", "延伸", "开悟", "异鸟扑击", "引导之星", "引火", "引雷针",
    "弱化之触", "弹回", "弹幕齐射", "弹跳药瓶", "强撑", "彗星", "彩虹", "彼岸一瞥",
    "彼岸咆哮", "征召上前", "征服者", "得力助手", "御血术", "循环", "微光", "心灵腐化",
    "心灵震慑", "心神不宁", "必备工具", "忧郁", "快速检索", "怀旧", "急躁", "怨恨",
    "恐惧", "恶魔之焰", "恶魔形态", "恶魔护盾", "悔恨", "惊逃", "愚行", "感染",
    "愤怒", "愧疚", "慷慨捐助", "懒惰", "战利品", "战斗专注", "战术大师", "战栗",
    "战火铸就", "战略大师", "战鼓", "戳击", "所向无敌", "手上技法", "打击", "打碎",
    "托举", "执迷", "扩容", "扫腿", "扫荡凝视", "扫荡射线", "扯碎", "抉择，抉择",
    "投掷匕首", "折射", "抢占先机", "护卫", "护驾！！！", "抱团", "拆卸", "拖延",
    "招架", "拟态", "拦截", "拳斗", "指导", "挑衅", "挽歌", "捕捉灵魂",
    "探寻", "探寻打击", "摧残", "撕咬", "撕碎", "撕裂", "播种", "收割",
    "收集光辉", "放松", "放血", "散射炮", "斗篷与匕首", "新月长矛", "新生之喜", "旋转工艺",
    "旋风斩", "无休手斧", "无处可逃", "无尽刀刃", "无情猛攻", "无惧疼痛", "既定事项", "早有准备",
    "时候未到", "明耀打击", "星位序列", "星尘", "星星点点", "星灭", "星界脉冲", "晕眩",
    "暗影之盾", "暗影步", "暗淡蓝点", "暴政", "暴涨", "暴走", "暴露", "暴风雨",
    "月面射击", "未掘宝石", "末日降临", "本能反应", "机器学习", "杀灭", "杂技", "杂耍",
    "来生", "根除", "榨取", "模仿学习", "模组改造", "横祸", "欺凌", "武器库",
    "武装", "死亡之舞", "死亡之门", "死亡使者", "死亡行军", "死神形态", "死者苏生", "残影",
    "残酷", "毒性爆发", "毒素", "毒雾", "永恒铠甲", "汇流", "污秽攻击", "洁净",
    "流光溢彩", "流星锤", "流星雨", "涂毒", "涅奥之怒", "消影", "淬炼刀刃", "深谋远虑",
    "混沌", "添柴", "清淤", "湮灭", "滚石", "漆黑", "潦草急就", "火焰屏障",
    "火箭飞拳", "灯火钥匙", "灰烬之灵", "灰烬打击", "灵体", "灵动步法", "灵魂", "灵魂绑定",
    "灵魂风暴", "灼伤", "炸弹", "炼制药水", "炽焰", "烙印", "烟囱", "热修复",
    "焚烧", "煤灰", "熔炉", "熔融之拳", "熵", "燃料", "燃烧", "燃烧契约",
    "爆发", "爪击", "特斯拉线圈", "牺牲", "狂乱撕扯", "狂乱逃离", "狂宴", "狂怒",
    "狠揍", "狩猎", "独白", "独门技术", "狱火", "猎杀者", "猛扑", "猛晃",
    "王之凝视", "王国资产", "王者之拳", "王者之踢", "环绕轨道", "玷污", "玻璃工艺", "球状闪电",
    "瓦解", "生产制造", "生存者", "电击", "电流相生", "疑虑", "疯狂科学", "疯狂进食",
    "痛击", "痛殴", "白噪声", "相信着你", "眼部攻击", "睡眠不佳", "破击", "破灭",
    "碎屑", "碎片整理", "碎骨", "碰撞轨迹", "磨蚀", "神化", "神气制胜", "祭品",
    "禁忌魔典", "秘密技法", "秘密武器", "究极打击", "究极防御", "空值", "突然一拳", "突破",
    "笨拙", "筹划", "箭雨", "类星体", "粒子墙", "精准", "精密瞄准", "精确切击",
    "精神过载", "紧勒", "紧追不放", "纠缠", "终结技", "绯红披风", "缓冲", "编译冲击",
    "羞耻", "群情激愤", "群星之子", "群星斗篷", "群星荟萃", "群蛇形态", "群起攻之", "羽化",
    "翻越撑击", "耸肩无视", "聚变", "肉盾", "肾上腺素", "背刺", "胜券在王", "能量汲取",
    "能量涌动", "腐化", "腐朽", "腐蚀波", "腐败", "自动化", "至亮之焰", "致命毒药",
    "致死性", "花样百出", "苦恼", "苦难", "荒疫打击", "萎靡", "葬送", "薪火之源",
    "藏宝图", "虚空", "虚空之唤", "虚空形态", "蛇咬", "蜃景", "融入暗影", "螺旋钻击",
    "血墙", "血肉戏法", "衰朽", "袖里乾坤", "被遗忘的仪式", "触不可及", "触媒", "计划妥当",
    "计策", "计算下注", "许愿", "调制", "谋划专家", "谋杀", "负能量脉冲", "贪婪",
    "贪婪之手", "趁势打击", "超临界态", "超能光束", "超质量体", "超越光速", "超频", "跃跃欲试",
    "跟踪", "踩踏", "轰击", "辉光", "辐射", "进阶之灾", "违逆", "连射",
    "连环拳", "连续反弹", "迫降", "迭代", "迷雾", "追踪之刃", "适应打击", "逃脱计划",
    "速行者", "遗传算法", "邪眼", "重压", "重启", "重振精神", "重构", "重锤",
    "野性", "金斧", "钙化", "钢铁风暴", "铁斩波", "铁蒺藜", "铃铛的诅咒", "铭记死亡",
    "铸剑者", "铸墙", "锤子时间", "锻打成型", "闪亮登场", "闪电霹雳", "闪躲翻滚", "防御",
    "降灵", "陨星", "陨石打击", "隐秘匕首", "隐秘藏品", "集中打击", "集结", "雕琢打击",
    "雷暴", "雷霆", "震荡波", "霉运", "霸权", "非凡技艺", "鞭打", "预借时间",
    "预判", "预备打击", "预言", "领会", "领域", "飞剑回旋镖", "飞溅", "飞跃",
    "飞镖", "骚动", "骸骨军团", "高速脱离", "鬼火", "鬼祟", "魔球", "黏液",
    "黑暗之拥", "黑暗镣铐", "黑洞", "万花筒", "三刃回旋镖", "三角铃鼓", "不休陀螺", "不安油灯",
    "不死符文", "书签", "五轮书", "亮片", "会员卡", "低语耳环", "余烬茶", "佛珠手链",
    "佩尔之泪", "佩尔之爪", "佩尔之牙", "佩尔之眼", "佩尔之翼", "佩尔之肉", "佩尔之血", "佩尔之角",
    "佩尔的增生组织", "佩尔的士兵（遗物）", "修书小刀", "共生病毒", "冰淇淋", "冻结之蛋", "准备背包", "击剑指南",
    "切肉刀", "利爪", "剃刀牙", "勇气投石索", "化学物X", "十字弓", "华美发束", "华美手镯",
    "卓越斗篷", "南瓜蜡烛", "卡戎之灰", "卷轴箱", "历史课", "历石", "原初之爪", "双截棍",
    "发光珍珠", "发条靴", "古老牙齿", "古茶具套装", "古茶具套装？？？", "古钱币", "召唤铃铛", "吃不完的糖",
    "吊灯", "君王矿石", "商人的地毯？？？", "图章戒指", "圆顶礼帽", "地精之角", "坚固钳子", "坦克斯的哨子",
    "壶铃", "多利之镜", "大帽子", "大蘑菇", "大锅", "大～抱抱", "天命所归", "天赋君权",
    "天选芝士", "天鹅绒颈圈", "失物盒", "头环", "奥利哈钢", "奥利哈钢？？？", "奥术卷轴", "娇嫩蕨草",
    "孙子兵法", "宝石面具", "宾邦", "寻龙尺", "小型扭蛋", "小提琴", "小血瓶", "小血瓶？？？",
    "小邮箱", "尖叫酒壶", "尘封魔典", "工具箱", "巨口储蓄罐", "巨大卷轴", "巨大扭蛋", "布质果实",
    "带刺手甲", "带骨肉", "干瘪之手", "幽灵种子", "开信刀", "开心小花", "开心小花？？？", "异蛇之眼",
    "异蛇之眼？？？", "异蛇头骨", "异鸟宝宝（遗物）", "弹珠袋", "彩虹戒指", "律动残余", "微型大炮", "微型帐篷",
    "忍术卷轴", "怀表", "恶魔之舌", "情感芯片", "意外光滑的石头", "战纹涂料", "战锤", "手里剑",
    "手钻", "打击木偶", "打击木偶？？？", "扭曲漏斗", "扭曲锤子", "投斧", "护喉甲", "抱抱先生",
    "招架盾", "招财异鱼", "拳刃", "捕梦网", "损毁头盔", "摆动球", "放电异虾", "故事书",
    "数据磁盘", "斗篷扣", "新叶", "无界命匣", "无礼之茶", "旺购客户感恩徽章", "旺购神秘券", "星盘",
    "星系仪", "星系尘埃", "月亮糕点", "木札", "李家华夫饼", "李家华夫饼？？？", "松动羊毛剪", "树叶药膏",
    "梨子", "棋子", "棱彩宝石", "橙型香盒", "橙色团块", "欧洛巴斯之触", "毒素之蛋", "水银沙漏",
    "永冻冰晶", "永恒羽毛", "沉重石板", "沙堡", "波纹水盆", "注能核心", "活动星图", "浮木",
    "海玻璃", "涅奥的护符", "涅奥的牺牲", "涅奥的苦痛", "涅奥骨骰", "添水", "潘多拉魔盒", "火龙果",
    "灯笼", "灵体外质", "炼金箱", "烘焙手套", "烛台", "烦人机关盒", "烫嘴可可", "熔岩灯",
    "熔岩石", "熔火之蛋", "燃烧之血", "燃烧木棍", "爬行动物饰品", "玉之剑", "王室印章", "王室猛毒",
    "玩具盒", "玻璃眼珠", "珠宝盒", "白兽雕像", "白星", "白银熔炉", "百年积木", "皇家枕头",
    "皮草大衣", "石之剑", "石化蟾蜍", "石炉加湿器", "破损核心", "硫磺", "碎石钻", "磨刀石",
    "神秘打火机", "空鸟笼", "符文电容器", "符文金字塔", "算盘", "精准剪刀", "精致折扇", "紫水晶茄子",
    "红头骨", "红面具", "纸蛙", "纸鹤", "结实绷带", "维特鲁威仆从", "缚魂命匣", "缩放仪",
    "美味饼干", "羽翼之靴", "羽翼护符", "肮脏地毯", "能量电池", "腌制活雾", "腰带扣", "臂甲",
    "自成型黏土", "舵盘", "船夹板", "艳丽围巾", "节拍器", "节日拉炮", "芒果", "芒果？？？",
    "花粉核心", "芳香蘑菇", "苦无", "草莓", "药水腰带", "药瓶皮套", "菲涅耳透镜", "营养汤",
    "营养牡蛎", "葬礼面具", "蛇之戒指", "蜥蜴尾巴", "螺线飞镖", "血染玫瑰", "诅咒珍珠", "象牙麻将牌",
    "贤者之石", "赌博筹码", "赐福鹿角", "赤牛", "转经轮", "轰鸣海螺", "迷你储君", "迷失鬼火",
    "送货员", "选择悖论", "遗忘之魂", "金刚杵", "金纸", "金色珍珠", "钓鱼竿", "钗",
    "钢笔尖", "钨合金棍", "钻石头冠", "铁棒", "铅制镇纸", "铜质鳞片", "铜钹", "铲子",
    "锁镰", "锚", "锚？？？", "镀金缆线", "长蛇戒指", "闪亮口红", "面包", "音乐盒",
    "音叉", "领主阳伞", "风的女儿", "风箱", "餐券", "骇人头盔", "骨笛", "骨茶",
    "黄金印", "黄金罗盘", "黑星", "黑暗之血", "黑石护符", "再生药水", "力量药水", "发光水",
    "固化药水", "士兵炖汤", "复制药水", "宇宙药剂", "尸鬼瓮", "幸运补剂", "异蛇之油", "异鱼之油",
    "扩容药水", "技能药水", "攻击药水", "敏捷药水", "无色药水", "明晰提取物", "明耀酊剂", "易伤药水",
    "星星药水", "果汁", "格挡药水", "欧洛巴斯之酸", "毒药水", "污浊药水", "流动铜液", "消亡粉末",
    "液态记忆", "混沌药水", "火焰药水", "灰水", "灾厄药水", "熔炉的祝福", "爆炸安瓿", "狡诈药水",
    "王之勇气", "瓶中精灵", "瓶中船", "瓶装潜能", "甲虫汁", "痊愈药水", "癫狂之触", "稳定血清",
    "精炼混沌", "缚魂药水", "罐装幽灵", "肌肉药水", "能力药水", "能量药水", "药水形状的石头", "虚弱药水",
    "赌徒特酿", "超巨化药水", "迅捷药水", "速度药水", "铁心药水", "镣铐药水", "集中药水", "预知之滴",
    "马萨雷斯的赠礼", "骨头酿", "鲜血药水", "黑暗精华", "龙涎香", "幸福结晶", "瓶装歌曲", "精密药水",
    "永世沙漏", "建筑师", "劫掠者刺客", "劫掠者斧手", "巨斧机器人", "战斗好伙伴V1.0", "战斗好伙伴V2.0", "战斗好伙伴V3.0",
    "盛碗虫（卵）", "盛碗虫（蜜）", "盛碗虫（石）", "盛碗虫（丝）", "劫掠者暴徒", "旧日雕像", "多尼斯异鸟", "异鸟宝宝（敌人）",
    "钙化邪教徒", "仪式兽", "啃咬机", "噬尸蛞蝓", "劫掠者弩手", "碾碎爪", "方柱构装体", "潮湿邪教徒",
    "残杀千足虫", "虔诚雕刻师", "蜂群术士", "外骨骼虫", "利齿之眼", "组装师", "商人？？？", "胖地精",
    "连枷骑士", "飞蝇菌子", "雾菇", "化石追踪者", "青蛙骑士", "毛绒伏地虫", "气态炸弹", "电球头",
    "地精佣兵", "守护机器人", "幽灵船", "猎人杀手", "感染棱柱", "墨宝", "同族信徒", "同族神官",
    "知识恶魔", "乐加维林族母", "树叶史莱姆（中）", "树叶史莱姆（小）", "活雾", "活体盾", "虱虫之祖", "魔法骑士",
    "蛮兽", "机甲骑士", "异螨", "小啃兽", "噪音机器人", "奥斯提", "直飞产卵虫", "猫头鹰法官",
    "佩尔的士兵（敌人）", "寄生惧魔", "花园幽灵鳗", "异蛙寄生虫", "拳击构装体", "女王", "火箭", "咬人卷轴",
    "海洋混混", "下水道蚌", "缩小甲虫", "鬼祟珊瑚群", "史莱姆狂战士", "蛇行扼杀者", "淤泥旋螺", "熟睡甲虫",
    "闪光贾克斯果", "卑鄙地精", "灵魂异鱼", "灵魂枢纽", "幽灵骑士", "棘刺蟾蜍", "戳刺机器人", "骇鳗",
    "实验体 #C14", "对手1型", "对手3型", "对手2型", "遗忘之物", "无厌沙虫", "失落之物", "胧光怪",
    "偷窃草蜢", "蟾蜍蝌蚪", "火炬头聚合体", "结实的卵", "劫掠者追踪手", "地道虫", "高塔炮手", "树枝史莱姆（中）",
    "树枝史莱姆（小）", "双尾鼠", "墨影幻灵", "藤蔓蹒跚者", "瀑布巨兽", "扭动虫", "电击机器人", "Decimillipede Segment (Back)",
    "Decimillipede Segment (Front)", "Decimillipede Segment (Middle)", "神秘骑士",
  ];

  const WORD_PACKS = {
    common: {
      id: 'common',
      name: { en: 'Common', zh: '常见' },
      description: {
        en: '38 everyday animals, objects, foods, and world landmarks.',
        zh: '包含常见动物、日常物品、美食饮品与世界地标（共 38 词）。',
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
    hkss: {
      id: 'hkss',
      name: { en: 'HK & SS', zh: '空洞骑士 & 丝之歌 (HK&SS)' },
      description: {
        en: '567 bosses, NPCs, charms, tools, items, and areas from Hollow Knight & Silksong.',
        zh: '收录《空洞骑士》与《丝之歌》共 567 个 Boss、NPC、护符、工具、道具与地点词条。',
      },
      words: buildHkssWords(HKSS_RAW_WORDS),
    },
    sts2: {
      id: 'sts2',
      name: { en: 'Slay the Spire 2 (STS2)', zh: '杀戮尖塔 2 (STS2)' },
      description: {
        en: '1067 cards, relics, potions, and enemies from Slay the Spire 2.',
        zh: '收录《杀戮尖塔 2》共 1067 个卡牌、遗物、药水与敌人词条。',
      },
      words: buildHkssWords(STS2_RAW_WORDS),
    },
  };

  const DEFAULT_PACK_IDS = ['common'];
  const ENABLEABLE_PACK_IDS = ['common', 'hkss', 'sts2'];
  const LEGACY_COMMON_IDS = new Set(['mixed', 'animals', 'objects', 'food', 'places']);

  function normalizePackIds(input, allowEmpty = false) {
    if (Array.isArray(input)) {
      const seen = new Set();
      const valid = [];
      for (const rawId of input) {
        const id = LEGACY_COMMON_IDS.has(rawId) ? 'common' : rawId;
        if (ENABLEABLE_PACK_IDS.includes(id) && !seen.has(id)) {
          seen.add(id);
          valid.push(id);
        }
      }
      if (valid.length || allowEmpty) return valid;
      return DEFAULT_PACK_IDS.slice();
    }
    if (typeof input === 'string') {
      const id = LEGACY_COMMON_IDS.has(input) ? 'common' : input;
      if (ENABLEABLE_PACK_IDS.includes(id)) return [id];
    }
    return DEFAULT_PACK_IDS.slice();
  }

  function getPackWords(packIdsOrPackId) {
    const ids = normalizePackIds(packIdsOrPackId, false);
    const seen = new Set();
    const out = [];
    for (const id of ids) {
      const pack = WORD_PACKS[id];
      if (!pack || !Array.isArray(pack.words)) continue;
      for (const w of pack.words) {
        const key = w && w.word && (w.word.en || w.word.zh);
        if (key && seen.has(key)) continue;
        if (key) seen.add(key);
        out.push(w);
      }
    }
    return out;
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
  Blindspot.DEFAULT_PACK_IDS = DEFAULT_PACK_IDS;
  Blindspot.ENABLEABLE_PACK_IDS = ENABLEABLE_PACK_IDS;
  Blindspot.normalizePackIds = normalizePackIds;
  Blindspot.BOT_QUESTIONS = BOT_QUESTIONS;
  Blindspot.getPackWords = getPackWords;
  Blindspot.getWordLabel = getWordLabel;
  Blindspot.detectQuestionViolation = detectQuestionViolation;
  Blindspot.inferBotAnswer = inferBotAnswer;
})(window);
