// Neighborhood Stray Cats Ecosystem for 《垃圾大王》
// 10 Scavenging Scenes x 2 Exclusive Pure Chinese Native Cats = 20 Cats (4 Poses Each)
// + 11th Scene (Home Courtyard) Rotating Unlocked Visitors & Heartfelt Gratitude Delivery
// + 20 Non-Sellable Keepsakes & Cozy Cat-Friend Diary (猫友手账)

import { ASSET_VER, LOCATIONS, ITEMS } from './gameConfig.js?v=167';

export const CAT_FEED_COST = 1; // Strictly fixed ¥1 dried fish — NEVER scales with level!

function makeCatSprites(id) {
  return {
    sit: `assets/cats/cat_${id}_sit.png${ASSET_VER}`,
    idle2: `assets/cats/cat_${id}_idle2.png${ASSET_VER}`,
    walk: `assets/cats/cat_${id}_walk.png${ASSET_VER}`,
    belly: `assets/cats/cat_${id}_belly.png${ASSET_VER}`,
  };
}

export const CAT_ROSTER = [
  // Lv.1 老居民楼 — 定制真猫「小满」&「大福」
  {
    id: 'xiaoman',
    num: 1,
    name: '小满',
    siteId: 'residential',
    coatTag: '狸三花 · 白胸',
    sizeScale: 0.99,
    idle2Kind: 'loaf',
    sprites: makeCatSprites('xiaoman'),
    petLines: [
      '呼噜呼噜~ 小满翻出软软的小肚皮给你摸！',
      '小满蹭了蹭你的指尖，尾巴卷成小问号~',
    ],
    feedLines: [
      '小满咔哧咔哧吃得真香，蹭了蹭你的裤脚~',
      '吃饱小鱼干的小满歪着头，记住了你的味道~',
    ],
    keepsake: {
      id: 'ks_xiaoman',
      name: '完整金黄银杏叶',
      icon: `assets/cats/keepsake_xiaoman.png${ASSET_VER}`,
      story: '第 {day} 天{tod}，小满悄悄穿过院门，把一片没咬坏的金黄银杏叶放在青石板上，歪头轻轻蹭了蹭你的裤脚。',
    },
  },
  {
    id: 'dafu',
    num: 2,
    name: '大福',
    siteId: 'residential',
    coatTag: '白围脖 · 小咖嘴',
    sizeScale: 1.01,
    idle2Kind: 'loaf',
    sprites: makeCatSprites('dafu'),
    petLines: [
      '大福露着圆滚滚的白肚皮直打呼噜，超乖！',
      '摸到下巴了~ 大福眯着眼轻轻踩起小奶来~',
    ],
    feedLines: [
      '大福迈着大白围脖神气凑近，一口叼走小鱼干！',
      '吃得满嘴喷香~ 大福朝你认真喵了一声！',
    ],
    keepsake: {
      id: 'ks_dafu',
      name: '透亮蓝玻璃弹珠',
      icon: `assets/cats/keepsake_dafu.png${ASSET_VER}`,
      story: '第 {day} 天{tod}，大福迈着雪白大围脖神气地踱进院子，从嘴边滚出一颗擦得锃亮的蓝玻璃弹珠送给了你。',
    },
  },
  // Lv.2 大学城宿舍
  {
    id: 'jingzhang',
    num: 3,
    name: '警长',
    siteId: 'university',
    coatTag: '黑猫警长 · 酷飒',
    sizeScale: 1.0,
    idle2Kind: 'loaf',
    sprites: makeCatSprites('jingzhang'),
    petLines: [
      '严肃站岗的警长一被摸头，秒变翻肚皮小乖猫！',
      '警长喉咙里发出稳稳的呼噜声，默许你继续撸~',
    ],
    feedLines: [
      '警长接过小鱼干干脆吃光，朝你敬了个猫猫注目礼！',
      '吃饱后警长晃着黑尾巴，悄悄记住了你家方向~',
    ],
    keepsake: {
      id: 'ks_jingzhang',
      name: '擦亮的旧铜纽扣',
      icon: `assets/cats/keepsake_jingzhang.png${ASSET_VER}`,
      story: '第 {day} 天{tod}，大学城值完班的警长绕道来小院，端端正正坐下，把一枚捡来擦亮的旧铜纽扣交到你脚边。',
    },
  },
  {
    id: 'danhuang',
    num: 4,
    name: '蛋黄',
    siteId: 'university',
    coatTag: '经典橘白 · 金被银床',
    sizeScale: 1.04,
    idle2Kind: 'loaf',
    sprites: makeCatSprites('danhuang'),
    petLines: [
      '胖乎乎的蛋黄一摸就倒，亮出雪白大肚皮打滚~',
      '蛋黄舒服得直眯眼，粉红小肉垫一蜷一蜷的！',
    ],
    feedLines: [
      '听见小鱼干响动，蛋黄立马支棱起身大快朵颐！',
      '蛋黄舔干净嘴角，心满意足地蹭了蹭你的手背~',
    ],
    keepsake: {
      id: 'ks_danhuang',
      name: '幸运四叶草小枝',
      icon: `assets/cats/keepsake_danhuang.png${ASSET_VER}`,
      story: '第 {day} 天{tod}，蛋黄圆滚滚地跑进小院，献宝似的把从宿舍草坪挑来的幸运四叶草放在了你面前。',
    },
  },
  // Lv.3 商业街后巷
  {
    id: 'zhaocai',
    num: 5,
    name: '招财',
    siteId: 'commercial',
    coatTag: '单袖橘白 · 麒麟臂',
    sizeScale: 1.03,
    idle2Kind: 'loaf',
    sprites: makeCatSprites('zhaocai'),
    petLines: [
      '招财举起一橘一白两只小爪，开心翻肚皮撒娇！',
      '摸摸招财的小圆脸，今天一定顺顺利利发小财~',
    ],
    feedLines: [
      '招财大步走来吃掉小鱼干，尾巴竖得像小天线！',
      '单袖小胖吃得津津有味，临走还回头看了你好几眼~',
    ],
    keepsake: {
      id: 'ks_zhaocai',
      name: '红绳小铜铃',
      icon: `assets/cats/keepsake_zhaocai.png${ASSET_VER}`,
      story: '第 {day} 天{tod}，院门口传来清脆的叮当声——招财叼着一枚系着小红绳的小铜铃，稳稳放到了石板上。',
    },
  },
  {
    id: 'aoliao',
    num: 6,
    name: '奥利奥',
    siteId: 'commercial',
    coatTag: '花斑奶牛 · 戏精',
    sizeScale: 0.99,
    idle2Kind: 'loaf',
    sprites: makeCatSprites('aoliao'),
    petLines: [
      '戏精奥利奥顺势原地打了个滚，小爪爪在空中乱划！',
      '奥利奥呼噜得像台小摩托，眼神亮晶晶的~',
    ],
    feedLines: [
      '奥利奥三两口炫完小鱼干，原地蹦跶了一下！',
      '小鱼干真香！奥利奥用脑门轻轻顶了顶你的手~',
    ],
    keepsake: {
      id: 'ks_aoliao',
      name: '半截红毛线球',
      icon: `assets/cats/keepsake_aoliao.png${ASSET_VER}`,
      story: '第 {day} 天{tod}，奥利奥一路拍着半截红毛线球滚进小院，玩得不亦乐乎后，郑重把它推到了你脚边。',
    },
  },
  // Lv.4 潮玩厂尾货仓
  {
    id: 'xiaoba',
    num: 7,
    name: '小八',
    siteId: 'toyfactory',
    coatTag: '自然高白 · 橘色块',
    sizeScale: 0.99,
    idle2Kind: 'loaf',
    sprites: makeCatSprites('xiaoba'),
    petLines: [
      '小八立马软乎乎摊成白年糕，露出粉嫩小肉垫！',
      '摸到头顶橘色块啦~ 小八舒服得轻轻哼唧了一声~',
    ],
    feedLines: [
      '小八迈着小碎步冲过来，小鱼干秒没！',
      '吃完小鱼干的小八开心舔舔鼻尖，眼神黏糊糊的~',
    ],
    keepsake: {
      id: 'ks_xiaoba',
      name: '闪亮星星小发卡',
      icon: `assets/cats/keepsake_xiaoba.png${ASSET_VER}`,
      story: '第 {day} 天{tod}，小八从潮玩厂门前顺路来串门，轻轻放下一枚亮闪闪的黄色星星小发卡送给你。',
    },
  },
  {
    id: 'naitang',
    num: 8,
    name: '奶糖',
    siteId: 'toyfactory',
    coatTag: '粉彩三花 · 淡橘雾蓝',
    sizeScale: 0.98,
    idle2Kind: 'lick',
    sprites: makeCatSprites('naitang'),
    petLines: [
      '软甜的奶糖歪倒在地露出毛茸茸小肚皮，超治愈！',
      '奶糖轻轻舔了舔你的指尖，温柔得像颗融化的糖~',
    ],
    feedLines: [
      '奶糖斯文地小口吃完小鱼干，浅蓝眼睛弯成月牙~',
      '奶糖吃完鱼干蹭了蹭你，记住你身上的暖意啦~',
    ],
    keepsake: {
      id: 'ks_naitang',
      name: '彩纸折的小星星',
      icon: `assets/cats/keepsake_naitang.png${ASSET_VER}`,
      story: '第 {day} 天{tod}，温柔的奶糖安静蹲在院门内，脚边整齐放着两颗不知从哪儿寻来的粉嫩折纸小星星。',
    },
  },
  // Lv.5 科技园写字楼
  {
    id: 'zhima',
    num: 9,
    name: '芝麻',
    siteId: 'techpark',
    coatTag: '银灰虎斑 · 绿眼',
    sizeScale: 1.0,
    idle2Kind: 'loaf',
    sprites: makeCatSprites('zhima'),
    petLines: [
      '酷酷的芝麻被摸了两下就破功，翻身露出银白肚皮！',
      '芝麻眯起翡翠绿眼，喉咙里咕噜咕噜响个不停~',
    ],
    feedLines: [
      '芝麻利落地吃掉小鱼干，尾巴高高翘起表示很满意！',
      '干完一顿加餐，芝麻友好地用脸颊蹭了蹭你~',
    ],
    keepsake: {
      id: 'ks_zhima',
      name: '亮晶晶银拉环',
      icon: `assets/cats/keepsake_zhima.png${ASSET_VER}`,
      story: '第 {day} 天{tod}，芝麻在写字楼下挑出最亮晶晶的一枚银拉环，一路珍重叼来放进你的小院。',
    },
  },
  {
    id: 'banban',
    num: 10,
    name: '半半',
    siteId: 'techpark',
    coatTag: '阴阳脸 · 半黑半橘',
    sizeScale: 0.99,
    idle2Kind: 'loaf',
    sprites: makeCatSprites('banban'),
    petLines: [
      '半半歪着一黑一橘的小花脸躺倒撒娇，太萌啦！',
      '摸摸半半的小耳朵，它开心得两只后爪直扑腾~',
    ],
    feedLines: [
      '半半欢快地走近吃掉小鱼干，一双亮眼笑眯眯的！',
      '半半吃完鱼干晃着花尾巴，悄悄记住了你的小院~',
    ],
    keepsake: {
      id: 'ks_banban',
      name: '黑白双色小纽扣',
      icon: `assets/cats/keepsake_banban.png${ASSET_VER}`,
      story: '第 {day} 天{tod}，半半专门叼来一枚和它一样“一半黑一半白”的小纽扣，放在你脚边得意地喵了一声。',
    },
  },
  // Lv.6 青瓷古窑坡
  {
    id: 'momo',
    num: 11,
    name: '墨墨',
    siteId: 'kiln',
    coatTag: '乌云盖雪 · 国风名相',
    sizeScale: 1.01,
    idle2Kind: 'lick',
    sprites: makeCatSprites('momo'),
    petLines: [
      '端庄的墨墨一被顺毛就躺平，雪白肚皮随便摸~',
      '墨墨慢悠悠眯眼打呼噜，自带古窑午后的慵懒劲儿~',
    ],
    feedLines: [
      '墨墨优雅踱步上前吃完小鱼干，朝你轻点了点头！',
      '小鱼干合胃口极了，墨墨甩甩墨黑尾巴记住了你~',
    ],
    keepsake: {
      id: 'ks_momo',
      name: '翠蓝小羽毛',
      icon: `assets/cats/keepsake_momo.png${ASSET_VER}`,
      story: '第 {day} 天{tod}，墨墨踏着青瓦余晖来到小院，轻轻放下了一根在古窑竹林捡到的翠蓝色小羽毛。',
    },
  },
  {
    id: 'quqi',
    num: 12,
    name: '曲奇',
    siteId: 'kiln',
    coatTag: '金丝玳瑁 · 焦糖碎金',
    sizeScale: 1.0,
    idle2Kind: 'loaf',
    sprites: makeCatSprites('quqi'),
    petLines: [
      '曲奇眯眼笑成一团焦糖小饼干，翻着肚皮呼噜不停~',
      '摸摸曲奇暖烘烘的背毛，手感像晒透太阳的毛毯！',
    ],
    feedLines: [
      '曲奇轻快走来吃光小鱼干，温温柔柔蹭了蹭你~',
      '曲奇满足地舔完嘴角，金棕色眼睛里闪着小星星~',
    ],
    keepsake: {
      id: 'ks_quqi',
      name: '圆滚滚小松果',
      icon: `assets/cats/keepsake_quqi.png${ASSET_VER}`,
      story: '第 {day} 天{tod}，曲奇从古窑坡松树下挑了一颗最圆滚滚的小松果，一路护着送到了你的院子里。',
    },
  },
  // Lv.7 花园小区
  {
    id: 'huajuan',
    num: 13,
    name: '花卷',
    siteId: 'apartment',
    coatTag: '经典三花 · 浓黑亮橘',
    sizeScale: 0.99,
    idle2Kind: 'loaf',
    sprites: makeCatSprites('huajuan'),
    petLines: [
      '花卷麻利地翻过身露出白肚皮，邀你多摸两把！',
      '花卷开心得小耳朵直抖，发出细细软软的呼噜声~',
    ],
    feedLines: [
      '花卷迈着轻盈猫步吃完小鱼干，尾巴摇出小浪花！',
      '吃饱喝足的花卷蹭了蹭你，准备找天去小院做客~',
    ],
    keepsake: {
      id: 'ks_huajuan',
      name: '粉嫩山茶花',
      icon: `assets/cats/keepsake_huajuan.png${ASSET_VER}`,
      story: '第 {day} 天{tod}，花卷轻轻叼着一朵刚落下的粉嫩山茶花走进小院，花瓣上还带着花园里的清香。',
    },
  },
  {
    id: 'taxue',
    num: 14,
    name: '踏雪',
    siteId: 'apartment',
    coatTag: '踏雪寻梅 · 玄黑四白袜',
    sizeScale: 1.0,
    idle2Kind: 'loaf',
    sprites: makeCatSprites('taxue'),
    petLines: [
      '踏雪张嘴开心一笑，举着四只小白袜翻肚皮打滚！',
      '摸到绿眼小黑侠的痒痒肉啦，呼噜声超大声~',
    ],
    feedLines: [
      '踏雪穿着四只小白袜大步赶来，一口吞下小鱼干！',
      '踏雪吃饱后神气抬头，记住你这位靠谱朋友啦~',
    ],
    keepsake: {
      id: 'ks_taxue',
      name: '雪白小贝壳',
      icon: `assets/cats/keepsake_taxue.png${ASSET_VER}`,
      story: '第 {day} 天{tod}，踏雪踩着四只雪白小袜子来敲门，送给你一枚在花园喷泉边发现的洁白小贝壳。',
    },
  },
  // Lv.8 影视城道具库
  {
    id: 'meiqiu',
    num: 15,
    name: '煤球',
    siteId: 'filmstudio',
    coatTag: '乌黑玄猫 · 琥珀黄眼',
    sizeScale: 1.01,
    idle2Kind: 'loaf',
    sprites: makeCatSprites('meiqiu'),
    petLines: [
      '黑亮亮的煤球躺平翻出小肉垫，大黄眼眯成缝！',
      '摸摸这团软乎乎的小黑云，呼噜声暖进心里~',
    ],
    feedLines: [
      '煤球乌黑发亮地迈步上前，飞快吃光小鱼干！',
      '煤球吃完鱼干闪着琥珀大眼望向你，超黏人~',
    ],
    keepsake: {
      id: 'ks_meiqiu',
      name: '暖橙小枫叶',
      icon: `assets/cats/keepsake_meiqiu.png${ASSET_VER}`,
      story: '第 {day} 天{tod}，煤球悄悄穿过暮色来到小院，放下了一片红得发亮的暖橙色小枫叶，陪你坐了好一会儿。',
    },
  },
  {
    id: 'tangyuan',
    num: 16,
    name: '汤圆',
    siteId: 'filmstudio',
    coatTag: '雪里拖枪 · 白身墨尾',
    sizeScale: 0.98,
    idle2Kind: 'loaf',
    sprites: makeCatSprites('tangyuan'),
    petLines: [
      '雪白软糯的汤圆一摸就翻肚皮，像颗滚来滚去的大汤圆！',
      '汤圆甩着乌黑小尾巴轻蹭你，笑得眉眼弯弯~',
    ],
    feedLines: [
      '汤圆迈着优雅小步吃完小鱼干，举高黑尾巴致谢！',
      '汤圆吃得心花怒放，轻轻喵了一声记住了你的味道~',
    ],
    keepsake: {
      id: 'ks_tangyuan',
      name: '圆润白鹅卵石',
      icon: `assets/cats/keepsake_tangyuan.png${ASSET_VER}`,
      story: '第 {day} 天{tod}，汤圆从影视城水池边叼回一颗圆润光滑的白鹅卵石，像极了它自己白白胖胖的模样。',
    },
  },
  // Lv.9 创意实木工坊
  {
    id: 'huzi',
    num: 17,
    name: '虎子',
    siteId: 'woodshop',
    coatTag: '中华大狸花 · M字虎纹',
    sizeScale: 1.02,
    idle2Kind: 'loaf',
    sprites: makeCatSprites('huzi'),
    petLines: [
      '威风凛凛的捕鼠王虎子，在你手下乖乖露肚皮打呼噜！',
      '虎子拿毛茸茸大脑袋使劲顶你的掌心，超信任你~',
    ],
    feedLines: [
      '虎子龙行虎步走过来吃掉小鱼干，气势十足！',
      '硬核大狸花认可你啦！吃饱后护送了你一小段~',
    ],
    keepsake: {
      id: 'ks_huzi',
      name: '完整小橡果',
      icon: `assets/cats/keepsake_huzi.png${ASSET_VER}`,
      story: '第 {day} 天{tod}，守木坊的虎子威风凛凛跨进院门，把一颗带小帽子的完整橡果稳稳放到你脚边。',
    },
  },
  {
    id: 'maoqiu',
    num: 18,
    name: '毛球',
    siteId: 'woodshop',
    coatTag: '长毛三花 · 蓬松大围脖',
    sizeScale: 1.04,
    idle2Kind: 'loaf',
    sprites: makeCatSprites('maoqiu'),
    petLines: [
      '毛球原地摊成一大朵蓬松云彩，满手都是软绵绵长毛！',
      '毛球晃着蓬松大尾巴翻肚皮撒娇，温柔得不行~',
    ],
    feedLines: [
      '毛球甩着大围脖走来吃掉小鱼干，仙气又贪吃！',
      '吃饱的毛球轻轻蹭了蹭你，蹭掉两根幸福小浮毛~',
    ],
    keepsake: {
      id: 'ks_maoqiu',
      name: '粉色毛绒小球',
      icon: `assets/cats/keepsake_maoqiu.png${ASSET_VER}`,
      story: '第 {day} 天{tod}，蓬松的毛球顺着风飘进小院，大方分享了自己最爱滚来滚去的粉色毛绒小球。',
    },
  },
  // Lv.10 半山别墅区
  {
    id: 'xueqiu',
    num: 19,
    name: '雪球',
    siteId: 'villa',
    coatTag: '临清狮子 · 蓝黄异瞳',
    sizeScale: 1.02,
    idle2Kind: 'loaf',
    sprites: makeCatSprites('xueqiu'),
    petLines: [
      '高贵的异瞳白猫雪球破例躺平打滚，蓝黄眼亮晶晶~',
      '雪球像团微凉又柔软的雪花，蹭得你满手温柔~',
    ],
    feedLines: [
      '雪球优雅迈步上前品尝小鱼干，显然比罐头还香！',
      '雪球吃完后轻轻舔爪，决定常下山来你家小院做客~',
    ],
    keepsake: {
      id: 'ks_xueqiu',
      name: '干花小雏菊',
      icon: `assets/cats/keepsake_xueqiu.png${ASSET_VER}`,
      story: '第 {day} 天{tod}，雪球从半山花园一路走来，把一朵洁白淡雅的小雏菊轻放在了你的青石院阶上。',
    },
  },
  {
    id: 'yuanbao',
    num: 20,
    name: '元宝',
    siteId: 'villa',
    coatTag: '金黄顺毛 · 眯眼招财',
    sizeScale: 1.04,
    idle2Kind: 'loaf',
    sprites: makeCatSprites('yuanbao'),
    petLines: [
      '金灿灿的元宝笑成一条缝，露出暖黄圆肚皮打呼噜~',
      '摸摸圆滚滚的招财大元宝，好运气悄悄涨起来啦！',
    ],
    feedLines: [
      '元宝迈着稳重小步吃掉小鱼干，尾巴高高翘起！',
      '元宝吃饱后满足蹭手，心里已经把你当自家人啦~',
    ],
    keepsake: {
      id: 'ks_yuanbao',
      name: '幸运旧铜钱',
      icon: `assets/cats/keepsake_yuanbao.png${ASSET_VER}`,
      story: '第 {day} 天{tod}，元宝眯着笑眼来敲小院门，从爪边推来一枚系着红绳的幸运旧铜钱，祝你财源滚滚。',
    },
  },
];

export const CAT_BY_ID = Object.fromEntries(CAT_ROSTER.map((c) => [c.id, c]));

export function getCatsForSite(siteId) {
  return CAT_ROSTER.filter((c) => c.siteId === siteId);
}

export function getUnlockedCatsForLevel(level = 1) {
  const lv = Math.max(1, Number(level) || 1);
  const unlockedSiteIds = new Set(
    LOCATIONS.filter((l) => l.playable && (l.reqLevel || 1) <= lv).map((l) => l.id)
  );
  return CAT_ROSTER.filter((c) => unlockedSiteIds.has(c.siteId));
}

// ============================================================================
// Calibrated Grounded Perches Across ALL 11 Scenes (Zero Floating / Zero Clip!)
// ============================================================================
export const HOME_PERCHES = [
  // Wall coping left of blue gate (safe during buyer visit & safe during compact overflow!)
  { id: 'home_wall_left', u: 0.468, v: 0.308, layer: 'wall', scale: 0.84, narrow: false, safeWithBuyer: true, safeWithOverflow: true },
  // Right gate stone pillar cap (safe during buyer visit & safe during compact overflow, clear of trash bin!)
  { id: 'home_pillar_right', u: 0.785, v: 0.292, layer: 'wall', scale: 0.80, narrow: true, safeWithBuyer: true, safeWithOverflow: true },
  // Center courtyard flagstones (right of woven sack, generous air gap clear of buyer!)
  { id: 'home_yard_center', u: 0.445, v: 0.448, layer: 'ground', scale: 0.98, narrow: false, safeWithBuyer: true, safeWithOverflow: true },
  // Inside open courtyard gate flagstones (prime welcome spot; avoided when NPC buyer stands there!)
  { id: 'home_gate_front', u: 0.665, v: 0.466, layer: 'ground', scale: 1.0, narrow: false, safeWithBuyer: false, safeWithOverflow: false },
  // Left-front courtyard flagstones near house (when no compact overflow)
  { id: 'home_yard_left', u: 0.365, v: 0.478, layer: 'ground', scale: 0.98, narrow: false, safeWithBuyer: true, safeWithOverflow: false },
];

export const SITE_PERCHES = {
  residential: [
    { id: 'res_wall_mid', u: 0.50, v: 0.194, layer: 'wall', scale: 0.84, narrow: false },
    { id: 'res_wall_right', u: 0.74, v: 0.194, layer: 'wall', scale: 0.84, narrow: false },
    { id: 'res_flank_left', u: 0.16, v: 0.278, layer: 'ground', scale: 0.86, narrow: false },
    { id: 'res_mid_left', kind: 'midlane', side: 'left', scale: 0.90, narrow: false },
    { id: 'res_mid_right', kind: 'midlane', side: 'right', scale: 0.90, narrow: false },
  ],
  university: [
    { id: 'uni_board_roof', u: 0.71, v: 0.234, layer: 'wall', scale: 0.82, narrow: false },
    { id: 'uni_fence_left', u: 0.18, v: 0.236, layer: 'wall', scale: 0.82, narrow: false },
    { id: 'uni_walk_right', u: 0.73, v: 0.278, layer: 'ground', scale: 0.86, narrow: false },
    { id: 'uni_mid_left', kind: 'midlane', side: 'left', scale: 0.90, narrow: false },
    { id: 'uni_mid_right', kind: 'midlane', side: 'right', scale: 0.90, narrow: false },
  ],
  commercial: [
    { id: 'com_roof_ledge', u: 0.67, v: 0.167, layer: 'wall', scale: 0.82, narrow: false },
    { id: 'com_ac_unit', u: 0.825, v: 0.193, layer: 'wall', scale: 0.74, narrow: true },
    { id: 'com_wall_left', u: 0.35, v: 0.200, layer: 'wall', scale: 0.82, narrow: false },
    { id: 'com_mid_left', kind: 'midlane', side: 'left', scale: 0.90, narrow: false },
    { id: 'com_mid_right', kind: 'midlane', side: 'right', scale: 0.90, narrow: false },
  ],
  toyfactory: [
    { id: 'toy_awning', u: 0.65, v: 0.195, layer: 'wall', scale: 0.80, narrow: false },
    { id: 'toy_roof_left', u: 0.32, v: 0.164, layer: 'wall', scale: 0.78, narrow: false },
    { id: 'toy_flank_right', u: 0.83, v: 0.278, layer: 'ground', scale: 0.86, narrow: false },
    { id: 'toy_mid_left', kind: 'midlane', side: 'left', scale: 0.90, narrow: false },
    { id: 'toy_mid_right', kind: 'midlane', side: 'right', scale: 0.90, narrow: false },
  ],
  techpark: [
    // Strictly grounded plaza flanks & midlane — NO giant cats on distant high-rise roofs!
    { id: 'tec_flank_left', u: 0.16, v: 0.278, layer: 'ground', scale: 0.86, narrow: false },
    { id: 'tec_flank_right', u: 0.84, v: 0.278, layer: 'ground', scale: 0.86, narrow: false },
    { id: 'tec_mid_left', kind: 'midlane', side: 'left', scale: 0.90, narrow: false },
    { id: 'tec_mid_right', kind: 'midlane', side: 'right', scale: 0.90, narrow: false },
  ],
  kiln: [
    { id: 'kiln_wall_left', u: 0.34, v: 0.194, layer: 'wall', scale: 0.84, narrow: false },
    { id: 'kiln_wall_mid', u: 0.55, v: 0.194, layer: 'wall', scale: 0.84, narrow: false },
    { id: 'kiln_flank_left', u: 0.16, v: 0.278, layer: 'ground', scale: 0.86, narrow: false },
    { id: 'kiln_mid_left', kind: 'midlane', side: 'left', scale: 0.90, narrow: false },
    { id: 'kiln_mid_right', kind: 'midlane', side: 'right', scale: 0.90, narrow: false },
  ],
  apartment: [
    { id: 'apt_shed_left', u: 0.32, v: 0.174, layer: 'wall', scale: 0.84, narrow: false },
    { id: 'apt_shed_right', u: 0.68, v: 0.174, layer: 'wall', scale: 0.84, narrow: false },
    { id: 'apt_flank_left', u: 0.16, v: 0.278, layer: 'ground', scale: 0.86, narrow: false },
    { id: 'apt_mid_left', kind: 'midlane', side: 'left', scale: 0.90, narrow: false },
    { id: 'apt_mid_right', kind: 'midlane', side: 'right', scale: 0.90, narrow: false },
  ],
  filmstudio: [
    { id: 'film_wall_mid', u: 0.44, v: 0.205, layer: 'wall', scale: 0.82, narrow: false },
    { id: 'film_door_floor', u: 0.56, v: 0.278, layer: 'ground', scale: 0.86, narrow: false },
    { id: 'film_flank_left', u: 0.17, v: 0.278, layer: 'ground', scale: 0.86, narrow: false },
    { id: 'film_mid_left', kind: 'midlane', side: 'left', scale: 0.90, narrow: false },
    { id: 'film_mid_right', kind: 'midlane', side: 'right', scale: 0.90, narrow: false },
  ],
  woodshop: [
    { id: 'wood_beam_left', u: 0.33, v: 0.155, layer: 'wall', scale: 0.80, narrow: false },
    { id: 'wood_beam_right', u: 0.64, v: 0.155, layer: 'wall', scale: 0.80, narrow: false },
    { id: 'wood_flank_right', u: 0.84, v: 0.278, layer: 'ground', scale: 0.86, narrow: false },
    { id: 'wood_mid_left', kind: 'midlane', side: 'left', scale: 0.90, narrow: false },
    { id: 'wood_mid_right', kind: 'midlane', side: 'right', scale: 0.90, narrow: false },
  ],
  villa: [
    { id: 'vil_pillar_left', u: 0.355, v: 0.228, layer: 'wall', scale: 0.82, narrow: true },
    { id: 'vil_pillar_right', u: 0.645, v: 0.228, layer: 'wall', scale: 0.82, narrow: true },
    { id: 'vil_flank_left', u: 0.16, v: 0.278, layer: 'ground', scale: 0.86, narrow: false },
    { id: 'vil_mid_left', kind: 'midlane', side: 'left', scale: 0.90, narrow: false },
    { id: 'vil_mid_right', kind: 'midlane', side: 'right', scale: 0.90, narrow: false },
  ],
};

// Uniform head-size height table (CSS px on 414px logical stage)
export function getPoseBaseHeightPx(catDef, poseKey) {
  if (poseKey === 'belly') return 47;
  if (poseKey === 'idle2') return catDef?.idle2Kind === 'lick' ? 58 : 44;
  if (poseKey === 'walk') return 56;
  return 60; // 'sit'
}

export function mapHomeBgPoint(u, v, skyPad = 0) {
  return {
    x: u * 414,
    y: skyPad + v * 736,
  };
}

export function mapJunkyardBgPoint(u, v, stageW = 414, stageH = 736) {
  const imgW = 756;
  const imgH = 1344;
  const scale = Math.max(stageW / imgW, stageH / imgH); // exact CSS background-size: cover
  const renderW = imgW * scale;
  const renderH = imgH * scale;
  const offsetX = (stageW - renderW) / 2; // exact CSS background-position: center top
  return {
    x: offsetX + u * renderW,
    y: v * renderH,
  };
}

/**
 * Resolves exact grounded (x, bottomY, heightPx) for a perch inside either 'home' or 'junkyard'.
 * Returns null if the perch is currently obstructed (e.g. narrow midlane gap on compact 16:9 T1 bag,
 * or blocked by NPC buyer / lifted overflow panel / top event strip).
 */
export function resolvePerchLayout(sceneKind, perch, catDef, poseKey, layout) {
  if (!perch || !catDef) return null;
  const baseH = getPoseBaseHeightPx(catDef, poseKey);
  const heightPx = Math.round(baseH * (catDef.sizeScale || 1) * (perch.scale || 1));

  if (sceneKind === 'home') {
    const { skyPad = 0, buyerHere = false, overflowCompact = false } = layout || {};
    if (buyerHere && !perch.safeWithBuyer) return null;
    if (overflowCompact && !perch.safeWithOverflow) return null;
    const pt = mapHomeBgPoint(perch.u, perch.v, skyPad);
    // Double-check against lifted overflow lower panel (skyPad + 336 on compact 16:9)
    const maxSafeBottom = overflowCompact ? skyPad + 332 : skyPad + 372;
    if (pt.y > maxSafeBottom) return null;
    if (pt.x < 34 || pt.x > 380) return null;
    return { x: Math.round(pt.x), bottomY: Math.round(pt.y), heightPx, narrow: !!perch.narrow, layer: perch.layer || 'ground' };
  }

  // Scavenging scene ('junkyard')
  const {
    stageW = 414,
    stageH = 736,
    skyPad = 0,
    hasEventStrip = false,
    dynamicGroundTop = 218,
    groundBot = 360,
    dynamicBagTop = 454,
    bagVisTop = 400,
    containerTier = 1,
  } = layout || {};

  if (perch.kind === 'midlane') {
    // Open sunlit pavement shoulders on left & right BETWEEN the ground grid and the bag/tricycle!
    // For T3..T6 vehicles, handlebars occupy the center while the left/right corners stay open down to dynamicBagTop - 4.
    const shoulderCeiling = containerTier >= 3 ? Math.max(bagVisTop + 20, dynamicBagTop - 8) : bagVisTop - 2;
    const minBottomY = groundBot + heightPx + 4;
    const maxBottomY = shoulderCeiling - 2;
    if (maxBottomY < minBottomY) return null; // Mathematically guarantees zero overlap with EITHER ground mat OR container!
    const x = perch.side === 'left' ? 48 : 366;
    const bottomY = Math.round((minBottomY + maxBottomY) / 2);
    return { x, bottomY, heightPx, narrow: false, layer: 'midlane' };
  }

  const pt = mapJunkyardBgPoint(perch.u, perch.v, stageW, stageH);
  // Horizontal screen margin check (accounts for horizontal cover crop on tall phones!)
  if (pt.x < 36 || pt.x > stageW - 36) return null;
  // Never overlap ground mat top border
  const maxY = dynamicGroundTop - 6;
  const clampedY = pt.y > maxY && pt.y <= maxY + 14 && perch.layer === 'ground' ? maxY : pt.y;
  if (clampedY > maxY) return null;
  // Never overlap top HUD / event strip
  const minTopY = skyPad + (hasEventStrip ? 74 : 46);
  if (clampedY - heightPx < minTopY - 8) return null;

  return { x: Math.round(pt.x), bottomY: Math.round(clampedY), heightPx, narrow: !!perch.narrow, layer: perch.layer || 'ground' };
}

// ============================================================================
// Persistent State Schema & Sanitization (Old-Save Safe & Corrupted-Save Safe!)
// ============================================================================
export function createDefaultCatState() {
  return {
    met: {},          // catId -> { metDay, feeds, pets, lastFedDay, giftsGiven, keepsakeDay, keepsakeTod }
    dailySite: {},    // siteId -> { day, spawns: [{ catId, perchId, initPose, flip }] }
    courtyard: {
      stamp: '',
      visitors: [],   // [{ catId, perchId, initPose, flip, gift: null | { kind, itemId?, keepsakeId?, fromSiteId? } }]
    },
    pendingGifts: [], // [{ catId, fromSiteId, earnedDay, earnedPhase }]
    feedDryStreak: 0,
    totalFeedsEver: 0,
    totalGiftsReceived: 0,
  };
}

export function ensureCatState(state) {
  if (!state || typeof state !== 'object') return createDefaultCatState();
  if (!state.cats || typeof state.cats !== 'object' || Array.isArray(state.cats)) {
    state.cats = createDefaultCatState();
    return state.cats;
  }
  const c = state.cats;
  if (!c.met || typeof c.met !== 'object' || Array.isArray(c.met)) c.met = {};
  const cleanMet = {};
  for (const [cid, rec] of Object.entries(c.met)) {
    if (!CAT_BY_ID[cid] || !rec || typeof rec !== 'object' || Array.isArray(rec)) continue;
    cleanMet[cid] = {
      metDay: Math.max(1, Math.floor(Number(rec.metDay) || 1)),
      feeds: Math.max(0, Math.floor(Number(rec.feeds) || 0)),
      pets: Math.max(0, Math.floor(Number(rec.pets) || 0)),
      lastFedDay: Math.max(0, Math.floor(Number(rec.lastFedDay) || 0)),
      giftsGiven: Math.max(0, Math.floor(Number(rec.giftsGiven) || 0)),
      keepsakeDay: rec.keepsakeDay ? Math.max(1, Math.floor(Number(rec.keepsakeDay) || 1)) : 0,
      keepsakeTod: rec.keepsakeTod === '清晨' || rec.keepsakeTod === '傍晚' ? rec.keepsakeTod : '',
    };
  }
  c.met = cleanMet;

  if (!c.dailySite || typeof c.dailySite !== 'object' || Array.isArray(c.dailySite)) c.dailySite = {};
  if (!c.courtyard || typeof c.courtyard !== 'object' || Array.isArray(c.courtyard)) {
    c.courtyard = { stamp: '', visitors: [] };
  }
  if (!Array.isArray(c.courtyard.visitors)) c.courtyard.visitors = [];
  c.courtyard.visitors = c.courtyard.visitors.filter((v) => v && CAT_BY_ID[v.catId]);

  if (!Array.isArray(c.pendingGifts)) c.pendingGifts = [];
  c.pendingGifts = c.pendingGifts.filter((g) => g && CAT_BY_ID[g.catId]).slice(0, 4);

  c.feedDryStreak = Number.isFinite(Number(c.feedDryStreak)) && Number(c.feedDryStreak) >= 0 ? Math.min(20, Math.floor(Number(c.feedDryStreak))) : 0;
  c.totalFeedsEver = Number.isFinite(Number(c.totalFeedsEver)) && Number(c.totalFeedsEver) >= 0 ? Math.floor(Number(c.totalFeedsEver)) : 0;
  c.totalGiftsReceived = Number.isFinite(Number(c.totalGiftsReceived)) && Number(c.totalGiftsReceived) >= 0 ? Math.floor(Number(c.totalGiftsReceived)) : 0;
  return c;
}

function pickRandom(arr, rng = Math.random) {
  if (!arr || arr.length === 0) return null;
  return arr[Math.floor(rng() * arr.length)];
}

function pickInitialPoseForPerch(perch, rng = Math.random) {
  // All 4 poses can appear naturally on wide ground/midlane; narrow stone pillars prefer sit/idle2
  const pool = perch?.narrow
    ? ['sit', 'sit', 'idle2', 'idle2']
    : perch?.layer === 'wall'
      ? ['sit', 'idle2', 'walk', 'sit', 'idle2']
      : ['sit', 'idle2', 'walk', 'belly'];
  return pickRandom(pool, rng) || 'sit';
}

// ============================================================================
// Scavenging Site Daily Spawn (Rolled ONCE per Day+Site — Zero Map-Switch Farming!)
// ============================================================================
export function ensureSiteCatsForToday(state, siteId, layout = null, rng = Math.random) {
  const cs = ensureCatState(state);
  const day = state.day || 1;
  const cached = cs.dailySite[siteId];
  if (cached && cached.day === day && Array.isArray(cached.spawns)) {
    return cached.spawns;
  }

  const residents = getCatsForSite(siteId);
  const perches = SITE_PERCHES[siteId] || [];
  if (!residents.length || !perches.length) {
    cs.dailySite[siteId] = { day, spawns: [] };
    return [];
  }

  // Low-frequency warm encounter: Day 1 at residential guarantees 1 cat (小满 or 大福!) for delightful discovery.
  // Normal days: ~68% 1 cat, ~18% both 2 cats, ~14% quiet day without cats.
  let count = 0;
  if (day === 1 && siteId === 'residential') {
    count = 1;
  } else {
    const r = rng();
    if (r < 0.14) count = 0;
    else if (r < 0.82) count = 1;
    else count = Math.min(2, residents.length);
  }

  // Filter perches that fit current layout (fallback to all non-midlane perches if layout omitted)
  const validPerches = layout
    ? perches.filter((p) => resolvePerchLayout('junkyard', p, residents[0], 'sit', layout) !== null)
    : perches.filter((p) => p.kind !== 'midlane');
  const usablePerches = validPerches.length > 0 ? validPerches : perches.filter((p) => p.kind !== 'midlane');

  const shuffledCats = [...residents].sort(() => rng() - 0.5).slice(0, count);
  const usedPerches = new Set();
  const spawns = [];

  for (const cat of shuffledCats) {
    const avail = usablePerches.filter((p) => !usedPerches.has(p.id));
    if (!avail.length) break;
    const p = pickRandom(avail, rng);
    usedPerches.add(p.id);
    spawns.push({
      catId: cat.id,
      perchId: p.id,
      initPose: pickInitialPoseForPerch(p, rng),
      flip: rng() < 0.42,
    });
  }

  cs.dailySite[siteId] = { day, spawns };
  return spawns;
}

// ============================================================================
// Home Courtyard Visitors & Delayed Cat-Gratitude Gift Delivery
// ============================================================================
function buildGratitudeGiftForCat(state, catId, fromSiteId, rng = Math.random) {
  const cs = ensureCatState(state);
  const rec = cs.met[catId] || {};
  const catDef = CAT_BY_ID[catId];
  const lv = Math.max(1, state.level || 1);

  // If this cat hasn't gifted its unique non-sellable keepsake yet:
  // 40% on 1st gratitude delivery, 100% guaranteed on 2nd gratitude delivery!
  if (catDef?.keepsake && !rec.keepsakeDay) {
    const giftsAlready = rec.giftsGiven || 0;
    if (giftsAlready >= 1 || rng() < 0.40) {
      return {
        kind: 'keepsake',
        keepsakeId: catDef.keepsake.id,
        fromSiteId: fromSiteId || catDef.siteId,
      };
    }
  }

  // Practical high-value reward (~60% Scratch Card, ~40% Mystery Box, tier matched to player level!)
  if (rng() < 0.60) {
    const itemId = lv >= 7 ? 'scratch_t3' : lv >= 3 ? 'scratch_t2' : 'scratch_t1';
    return {
      kind: 'scratch',
      itemId,
      fromSiteId: fromSiteId || catDef?.siteId || 'residential',
    };
  }
  const itemId = lv >= 8 ? 'mystery_t3' : lv >= 4 ? 'mystery_t2' : 'mystery_t1';
  return {
    kind: 'box',
    itemId,
    fromSiteId: fromSiteId || catDef?.siteId || 'residential',
  };
}

/**
 * Preserves any unclaimed gratitude gifts from current courtyard visitors back into pendingGifts
 * before rolling a new courtyard phase (e.g. sleeping to next morning), so gifts are NEVER lost!
 */
export function preserveUnclaimedCourtyardGifts(state) {
  const cs = ensureCatState(state);
  const existing = cs.courtyard?.visitors || [];
  for (const v of existing) {
    if (v?.gift && CAT_BY_ID[v.catId]) {
      const alreadyQueued = cs.pendingGifts.some((pg) => pg.catId === v.catId);
      if (!alreadyQueued) {
        cs.pendingGifts.unshift({
          catId: v.catId,
          fromSiteId: v.gift.fromSiteId || CAT_BY_ID[v.catId].siteId,
          earnedDay: Math.max(1, (state.day || 1) - 1),
          earnedPhase: 'preserved',
          preRolledGift: v.gift,
        });
      }
    }
  }
  cs.pendingGifts = cs.pendingGifts.slice(0, 4);
}

/**
 * Refreshes Home Courtyard visitors for the current `(day, phase)`.
 * Called cleanly on `settleReturnHome` (evening arrival), `advanceToNextDay` (morning), and lazy first boot.
 */
export function ensureCourtyardCats(state, { buyerHere = false, overflowCompact = false, forceRefresh = false } = {}, rng = Math.random) {
  const cs = ensureCatState(state);
  const stamp = `${state.day || 1}_${state.phase || 'morning'}`;
  if (!forceRefresh && cs.courtyard.stamp === stamp) {
    return cs.courtyard.visitors;
  }

  if (forceRefresh) {
    preserveUnclaimedCourtyardGifts(state);
  }

  const validPerches = HOME_PERCHES.filter((p) => {
    if (buyerHere && !p.safeWithBuyer) return false;
    if (overflowCompact && !p.safeWithOverflow) return false;
    return true;
  });
  const poolPerches = validPerches.length > 0 ? validPerches : HOME_PERCHES.filter((p) => p.safeWithBuyer && p.safeWithOverflow);

  const visitors = [];
  const usedCatIds = new Set();
  const usedPerchIds = new Set();

  // 1. Priority: Deliver 1 queued gratitude gift whose feeding happened BEFORE this courtyard arrival!
  const eligibleIdx = cs.pendingGifts.findIndex((pg) => {
    if (!pg || !CAT_BY_ID[pg.catId]) return false;
    if (pg.earnedPhase === 'preserved') return true;
    if ((pg.earnedDay || 0) < (state.day || 1)) return true;
    // Fed during outing -> arrives immediately upon evening return home!
    if (pg.earnedDay === state.day && pg.earnedPhase === 'outing' && state.phase === 'evening') return true;
    return false;
  });

  if (eligibleIdx >= 0) {
    const [pg] = cs.pendingGifts.splice(eligibleIdx, 1);
    const gift = pg.preRolledGift || buildGratitudeGiftForCat(state, pg.catId, pg.fromSiteId, rng);
    // Prefer open courtyard flagstones (gate front or yard center) for gift delivery!
    const prefIds = ['home_gate_front', 'home_yard_center', 'home_yard_left', 'home_wall_left', 'home_pillar_right'];
    const perch =
      prefIds.map((id) => poolPerches.find((p) => p.id === id)).find(Boolean) || poolPerches[0];
    if (perch) {
      usedCatIds.add(pg.catId);
      usedPerchIds.add(perch.id);
      visitors.push({
        catId: pg.catId,
        perchId: perch.id,
        initPose: 'sit',
        flip: false,
        gift,
      });
    }
  }

  // 2. Casual visiting cat from ALL currently unlocked sites (zero spoilers for locked maps!)
  // Cats fed >= 2 times get 2.5x higher chance to come sunbathe on your courtyard wall!
  const unlocked = getUnlockedCatsForLevel(state.level || 1).filter((c) => !usedCatIds.has(c.id));
  const wantCasual = visitors.length === 0 ? (rng() < 0.72 ? 1 : 0) : rng() < 0.45 ? 1 : 0;

  if (wantCasual > 0 && unlocked.length > 0) {
    const availPerches = poolPerches.filter((p) => !usedPerchIds.has(p.id));
    if (availPerches.length > 0) {
      const weights = unlocked.map((c) => {
        const rec = cs.met[c.id];
        if (!rec) return 1.0;
        if (rec.feeds >= 3) return 2.8;
        if (rec.feeds >= 1) return 1.8;
        return 1.25;
      });
      const sumW = weights.reduce((a, b) => a + b, 0);
      let roll = rng() * sumW;
      let picked = unlocked[0];
      for (let i = 0; i < unlocked.length; i++) {
        roll -= weights[i];
        if (roll <= 0) {
          picked = unlocked[i];
          break;
        }
      }
      const p = pickRandom(availPerches, rng);
      usedCatIds.add(picked.id);
      usedPerchIds.add(p.id);
      visitors.push({
        catId: picked.id,
        perchId: p.id,
        initPose: pickInitialPoseForPerch(p, rng),
        flip: rng() < 0.45,
        gift: null,
      });
    }
  }

  cs.courtyard = { stamp, visitors };
  return visitors;
}

// ============================================================================
// Interactions: Free Petting (摸摸头 -> 翻肚皮), Fixed ¥1 Feeding (喂小鱼干 -> 站起+爱心), Claim Gift
// ============================================================================
function touchMetRecord(state, catId) {
  const cs = ensureCatState(state);
  let rec = cs.met[catId];
  let isNewMet = false;
  if (!rec) {
    isNewMet = true;
    rec = {
      metDay: state.day || 1,
      feeds: 0,
      pets: 0,
      lastFedDay: 0,
      giftsGiven: 0,
      keepsakeDay: 0,
      keepsakeTod: '',
    };
    cs.met[catId] = rec;
  }
  return { rec, isNewMet };
}

export function petCatInState(state, catId, rng = Math.random) {
  const catDef = CAT_BY_ID[catId];
  if (!catDef) return { ok: false };
  const { rec, isNewMet } = touchMetRecord(state, catId);
  rec.pets = (rec.pets || 0) + 1;
  const line = pickRandom(catDef.petLines, rng) || `${catDef.name}开心地翻出肚皮打呼噜~`;
  return { ok: true, isNewMet, line, cat: catDef };
}

export function canFeedCatToday(state, catId) {
  const cs = ensureCatState(state);
  const rec = cs.met[catId];
  return !(rec && rec.lastFedDay === (state.day || 1));
}

export function feedCatInState(state, catId, fromSiteId = null, rng = Math.random) {
  const catDef = CAT_BY_ID[catId];
  if (!catDef) return { ok: false, reason: 'unknown_cat' };
  const cs = ensureCatState(state);
  const curDay = state.day || 1;
  const existing = cs.met[catId];
  if (existing && existing.lastFedDay === curDay) {
    return { ok: false, reason: 'already_fed_today', line: `${catDef.name}今天吃饱小鱼干啦，正满足打呼噜呢~` };
  }
  const curMoney = Math.round(((state.money || 0) + 1e-9) * 10) / 10;
  if (curMoney < CAT_FEED_COST) {
    return { ok: false, reason: 'not_enough_money', line: `钱包还差一点，攒够 ¥${CAT_FEED_COST} 就能买小鱼干啦~` };
  }

  state.money = Math.max(0, Math.round(((curMoney - CAT_FEED_COST) + 1e-9) * 10) / 10);
  const { rec, isNewMet } = touchMetRecord(state, catId);
  rec.feeds = (rec.feeds || 0) + 1;
  rec.lastFedDay = curDay;
  cs.totalFeedsEver = (cs.totalFeedsEver || 0) + 1;

  // Roll gratitude gift delivery (queued for courtyard visit — NEVER interrupts scavenging!)
  // 100% guaranteed on very first feed ever, else 45% base chance + 100% implicit 3-feed pity!
  const alreadyQueuedForCat = cs.pendingGifts.some((pg) => pg.catId === catId);
  const hitGratitude =
    !alreadyQueuedForCat &&
    cs.pendingGifts.length < 2 &&
    (cs.totalFeedsEver === 1 || cs.feedDryStreak >= 2 || rng() < 0.45);

  if (hitGratitude) {
    cs.feedDryStreak = 0;
    cs.pendingGifts.push({
      catId,
      fromSiteId: fromSiteId || catDef.siteId,
      earnedDay: curDay,
      earnedPhase: state.phase || 'outing',
    });
  } else {
    cs.feedDryStreak = (cs.feedDryStreak || 0) + 1;
  }

  const line = pickRandom(catDef.feedLines, rng) || `${catDef.name}吃得真香！它蹭了蹭你，记住了你的味道~`;
  return {
    ok: true,
    isNewMet,
    queuedGratitude: hitGratitude,
    line,
    cat: catDef,
  };
}

export function claimCourtyardCatGift(state, catId, pushStorageFn) {
  const cs = ensureCatState(state);
  const visitor = (cs.courtyard?.visitors || []).find((v) => v.catId === catId && v.gift);
  if (!visitor) return { ok: false, reason: 'no_gift' };

  const catDef = CAT_BY_ID[catId];
  const gift = visitor.gift;
  visitor.gift = null; // Idempotent clear!

  const { rec } = touchMetRecord(state, catId);
  rec.giftsGiven = (rec.giftsGiven || 0) + 1;
  cs.totalGiftsReceived = (cs.totalGiftsReceived || 0) + 1;

  if (gift.kind === 'keepsake') {
    const tod = state.phase === 'evening' ? '傍晚' : '清晨';
    if (!rec.keepsakeDay) {
      rec.keepsakeDay = state.day || 1;
      rec.keepsakeTod = tod;
    }
    const story = (catDef?.keepsake?.story || '')
      .replace('{day}', String(rec.keepsakeDay))
      .replace('{tod}', rec.keepsakeTod || tod);
    return {
      ok: true,
      kind: 'keepsake',
      cat: catDef,
      keepsake: catDef?.keepsake,
      story,
    };
  }

  // Practical reward: Scratch Card or Mystery Box -> safely enters warehouse (or overflow if full!)
  const itemDef = ITEMS[gift.itemId];
  if (itemDef && typeof pushStorageFn === 'function') {
    if (itemDef.isScratchCard) state.everSeenTicket = true;
    if (itemDef.isMysteryBox) state.everSeenBox = true;
    pushStorageFn(state, gift.itemId, 1, true);
  }
  return {
    ok: true,
    kind: gift.kind,
    cat: catDef,
    itemDef,
    itemId: gift.itemId,
  };
}

export function getCatDiarySummary(state) {
  const cs = ensureCatState(state);
  let metCount = 0;
  let keepsakeCount = 0;
  for (const cat of CAT_ROSTER) {
    const rec = cs.met[cat.id];
    if (rec) {
      metCount += 1;
      if (rec.keepsakeDay > 0) keepsakeCount += 1;
    }
  }
  return {
    totalCats: CAT_ROSTER.length,
    metCount,
    keepsakeCount,
  };
}

export function getAllCatAssetUrls() {
  const urls = [];
  for (const cat of CAT_ROSTER) {
    urls.push(cat.sprites.sit, cat.sprites.idle2, cat.sprites.walk, cat.sprites.belly);
    if (cat.keepsake?.icon) urls.push(cat.keepsake.icon);
  }
  return urls;
}
