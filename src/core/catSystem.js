// Neighborhood Stray Cats Ecosystem for 《垃圾大王》 (v1.6.8)
// - Unlocks ONLY after first recycling buyer visit / first income (player has money for ¥1 dried fish)
// - 10 Scavenging Scenes x 2 Exclusive Pure Chinese Native Cats = 20 Cats
// - 0..10 Pure Companionship Affinity: ¥1 dried fish = +1/day (max 1/day/cat); petting = free emotional warmth (0 affinity)
// - Must interact >=1 time to "meet" (record in 猫友手账); affinity >= 3 unlocks Home Courtyard visits & gratitude gifts
// - 20 Decoupled Shared Warm Keepsakes (ANY familiar cat can bring ANY cozy keepsake)
// - Chronological 《深宫曲》-style per-cat memory log (相伴记事)
// - Strictly ZERO garbage-pile / floating perches across all 11 scenes (solid ledges + multi-zone clean ground)

import { ASSET_VER, LOCATIONS, ITEMS } from './gameConfig.js?v=180';
import { CAT_RIG_DATA } from './catRigData.js?v=180';

export const CAT_FEED_COST = 1; // Strictly fixed ¥1 dried fish — NEVER scales with level!
export const CAT_MAX_AFFINITY = 10;
export const CAT_COURTYARD_MIN_AFFINITY = 3; // Feed 3 times -> familiar -> visits courtyard & brings gifts!

function makeCatSprites(id) {
  return {
    sit: `assets/cats/cat_${id}_sit.png${ASSET_VER}`,
    idle2: `assets/cats/cat_${id}_idle2.png${ASSET_VER}`,
    walk: `assets/cats/cat_${id}_walk.png${ASSET_VER}`,
    belly: `assets/cats/cat_${id}_belly.png${ASSET_VER}`,
  };
}

/**
 * Pure color-coded affinity tier (ZERO developer text titles shown to player!):
 * 0~2 green -> 3~5 yellow -> 6~9 orange -> 10 red
 */
export function getCatAffinityTone(score = 0) {
  const n = Math.max(0, Math.min(CAT_MAX_AFFINITY, Math.floor(Number(score) || 0)));
  if (n >= 10) return 'red';
  if (n >= 6) return 'orange';
  if (n >= 3) return 'yellow';
  return 'green';
}

/**
 * Shared 20-item cozy non-sellable keepsake pool (DECOUPLED from individual cats!).
 * Any familiar stray cat (affinity >= 3) can randomly bring any cozy keepsake to your courtyard,
 * and the real gift + giver + date are permanently written into that cat's personal 相伴记事!
 */
export const CAT_WARM_GIFTS = [
  { id: 'ks_xiaoman', name: '金黄银杏叶', icon: `assets/cats/keepsake_xiaoman.png${ASSET_VER}`, story: '{cat}悄悄穿过院门，把一片完整金黄的银杏叶放在你脚边，歪头轻轻蹭了蹭你的裤脚。' },
  { id: 'ks_dafu', name: '透亮蓝玻璃弹珠', icon: `assets/cats/keepsake_dafu.png${ASSET_VER}`, story: '{cat}踱进院子，从嘴边滚出一颗擦得锃亮的蓝玻璃弹珠送给了你。' },
  { id: 'ks_jingzhang', name: '旧铜纽扣', icon: `assets/cats/keepsake_jingzhang.png${ASSET_VER}`, story: '{cat}端端正正坐在青石板上，把一枚捡来擦亮的旧铜纽扣交到你脚边。' },
  { id: 'ks_danhuang', name: '幸运四叶草', icon: `assets/cats/keepsake_danhuang.png${ASSET_VER}`, story: '{cat}献宝似的跑进小院，把从路边草坪挑来的幸运四叶草轻轻放在你面前。' },
  { id: 'ks_zhaocai', name: '红绳小铜铃', icon: `assets/cats/keepsake_zhaocai.png${ASSET_VER}`, story: '院门口传来清脆的叮当声——{cat}叼着一枚系着小红绳的小铜铃，稳稳放到了石板上。' },
  { id: 'ks_aoliao', name: '红毛线小球', icon: `assets/cats/keepsake_aoliao.png${ASSET_VER}`, story: '{cat}一路拍着半截红毛线球滚进小院，玩得不亦乐乎后，郑重把它推到了你脚边。' },
  { id: 'ks_xiaoba', name: '星星小发卡', icon: `assets/cats/keepsake_xiaoba.png${ASSET_VER}`, story: '{cat}顺路来院里串门，轻轻放下一枚亮闪闪的黄色星星小发卡送给你。' },
  { id: 'ks_naitang', name: '折纸小星星', icon: `assets/cats/keepsake_naitang.png${ASSET_VER}`, story: '{cat}安静蹲在院门内，脚边整齐放着两颗不知从哪儿寻来的粉嫩折纸小星星。' },
  { id: 'ks_zhima', name: '亮晶晶银拉环', icon: `assets/cats/keepsake_zhima.png${ASSET_VER}`, story: '{cat}在街角挑出最亮晶晶的一枚银拉环，一路珍重叼来放进你的小院。' },
  { id: 'ks_banban', name: '黑白双色小纽扣', icon: `assets/cats/keepsake_banban.png${ASSET_VER}`, story: '{cat}专门叼来一枚一半黑一半白的小纽扣，放在你脚边得意地喵了一声。' },
  { id: 'ks_momo', name: '翠蓝小羽毛', icon: `assets/cats/keepsake_momo.png${ASSET_VER}`, story: '{cat}踏着微风来到小院，轻轻放下了一根在树荫下捡到的翠蓝色小羽毛。' },
  { id: 'ks_quqi', name: '圆滚滚小松果', icon: `assets/cats/keepsake_quqi.png${ASSET_VER}`, story: '{cat}从松树下挑了一颗最圆滚滚的小松果，一路护着送到了你的院子里。' },
  { id: 'ks_huajuan', name: '粉嫩山茶花', icon: `assets/cats/keepsake_huajuan.png${ASSET_VER}`, story: '{cat}轻轻叼着一朵刚落下的粉嫩山茶花走进小院，花瓣上还带着微甜的花香。' },
  { id: 'ks_taxue', name: '雪白小贝壳', icon: `assets/cats/keepsake_taxue.png${ASSET_VER}`, story: '{cat}轻快地来敲小院门，送给你一枚在喷泉池边发现的洁白小贝壳。' },
  { id: 'ks_meiqiu', name: '暖橙小枫叶', icon: `assets/cats/keepsake_meiqiu.png${ASSET_VER}`, story: '{cat}悄无声息地溜进小院，放下了一片红得发亮的暖橙色小枫叶，陪你坐了好一会儿。' },
  { id: 'ks_tangyuan', name: '圆润白鹅卵石', icon: `assets/cats/keepsake_tangyuan.png${ASSET_VER}`, story: '{cat}从水池边叼回一颗圆润光滑的白鹅卵石，轻轻推到了你脚边。' },
  { id: 'ks_huzi', name: '完整小橡果', icon: `assets/cats/keepsake_huzi.png${ASSET_VER}`, story: '{cat}大步跨进院门，把一颗戴着小帽子的完整橡果稳稳放到你脚边。' },
  { id: 'ks_maoqiu', name: '粉色毛绒小球', icon: `assets/cats/keepsake_maoqiu.png${ASSET_VER}`, story: '{cat}摇着尾巴走进小院，大方分享了自己最爱滚来滚去的粉色毛绒小球。' },
  { id: 'ks_xueqiu', name: '白色小雏菊', icon: `assets/cats/keepsake_xueqiu.png${ASSET_VER}`, story: '{cat}一路轻盈走来，把一朵洁白淡雅的小雏菊轻放在了你的青石院阶上。' },
  { id: 'ks_yuanbao', name: '红绳旧铜钱', icon: `assets/cats/keepsake_yuanbao.png${ASSET_VER}`, story: '{cat}眯着笑眼来敲小院门，从爪边推来一枚系着红绳的幸运旧铜钱。' },
];

export const WARM_GIFT_BY_ID = Object.fromEntries(CAT_WARM_GIFTS.map((g) => [g.id, g]));

export const CAT_ROSTER = [
  // Lv.1 老居民楼
  {
    id: 'xiaoman',
    num: 1,
    name: '小满',
    siteId: 'residential',
    gender: 'female',
    age: 1,
    neutered: true,
    trait: '粘人精',
    sizeScale: 0.99,
    idle2Kind: 'loaf',
    sprites: makeCatSprites('xiaoman'),
    shyPetLines: ['小满歪头闻了闻你的指尖，轻轻摇了摇尾巴~', '小满微眯起眼，开心地蹭了蹭你的手心~'],
    petLines: ['呼噜呼噜~ 小满舒服得直蹭你的掌心！', '小满开心得尾巴卷成了小问号~'],
    feedLines: ['小满开心地吃掉小鱼干，轻轻蹭了蹭你~', '小满眯眼朝你喵了一声，记住了你的味道~'],
  },
  {
    id: 'dafu',
    num: 2,
    name: '大福',
    siteId: 'residential',
    gender: 'female',
    age: 1,
    neutered: true,
    trait: '开朗活泼',
    sizeScale: 1.01,
    idle2Kind: 'loaf',
    sprites: makeCatSprites('dafu'),
    shyPetLines: ['大福认真打量了你两眼，乖乖让你顺了顺毛~', '大福轻抖了一下耳朵，发出细细的呼噜声~'],
    petLines: ['大福眯着眼直打呼噜，超乖！', '摸到下巴啦~ 大福舒服得轻轻踩起小奶来~'],
    feedLines: ['大福开心地叼走小鱼干，朝你认真喵了一声！', '大福吃得心满意足，尾巴神气地翘了起来~'],
  },
  // Lv.2 大学城宿舍
  {
    id: 'jingzhang',
    num: 3,
    name: '警长',
    siteId: 'university',
    gender: 'male',
    age: 3,
    neutered: true,
    trait: '热心小太阳',
    sizeScale: 1.0,
    idle2Kind: 'loaf',
    sprites: makeCatSprites('jingzhang'),
    shyPetLines: ['精神抖擞的警长凑过来闻了闻，乖乖让你摸了摸头~', '警长神气地坐直身子让你顺毛，耳朵开心抖了抖~'],
    petLines: ['警长喉咙里发出稳稳的呼噜声，超享受你顺毛~', '巡逻完的警长一被摸头，瞬间眯起笑眼来！'],
    feedLines: ['警长干脆利落地吃掉小鱼干，朝你满意点了点头！', '警长晃着尾巴，开心地记住了你的好~'],
  },
  {
    id: 'danhuang',
    num: 4,
    name: '蛋黄',
    siteId: 'university',
    gender: 'male',
    age: 2,
    neutered: true,
    trait: '元气干饭王',
    sizeScale: 1.04,
    idle2Kind: 'loaf',
    sprites: makeCatSprites('danhuang'),
    shyPetLines: ['圆滚滚的蛋黄眨巴眨巴眼，乖乖低下头给你摸~', '蛋黄软乎乎地缩了缩脖子，发出一声轻呼噜~'],
    petLines: ['蛋黄舒服得直眯眼，粉红小肉垫一蜷一蜷的！', '胖乎乎的蛋黄一摸就呼噜得像台小马达~'],
    feedLines: ['蛋黄开心极了，吃完小鱼干蹭了蹭你的手背~', '一见到小鱼干，蛋黄整只猫都亮晶晶的！'],
  },
  // Lv.3 商业街后巷
  {
    id: 'zhaocai',
    num: 5,
    name: '招财',
    siteId: 'commercial',
    gender: 'male',
    age: 2,
    neutered: true,
    trait: '爱笑社牛',
    sizeScale: 1.03,
    idle2Kind: 'loaf',
    sprites: makeCatSprites('zhaocai'),
    shyPetLines: ['招财歪着小圆脸让你摸了两下，眼神亮晶晶~', '招财抖抖胡须，友善地轻碰了碰你的手心~'],
    petLines: ['摸摸招财的小圆脸，今天一定顺顺利利~', '招财舒服地仰起小下巴，呼噜声软绵绵的！'],
    feedLines: ['招财开心地吃掉小鱼干，尾巴竖得像小天线！', '招财满心欢喜，临走还回头看了你好几眼~'],
  },
  {
    id: 'aoliao',
    num: 6,
    name: '奥利奥',
    siteId: 'commercial',
    gender: 'male',
    age: 1,
    neutered: true,
    trait: '精力小马达',
    sizeScale: 0.99,
    idle2Kind: 'loaf',
    sprites: makeCatSprites('aoliao'),
    shyPetLines: ['奥利奥好奇地凑近闻了闻，甩着尾巴让你摸~', '奥利奥歪头看了你一眼，轻轻喵了一声~'],
    petLines: ['奥利奥呼噜得像台小摩托，眼神亮晶晶的~', '奥利奥开心地拿脑门直顶你的手指！'],
    feedLines: ['奥利奥兴奋地原地蹦跶了一下，超喜欢小鱼干！', '奥利奥用脑门轻轻顶了顶你表示感谢~'],
  },
  // Lv.4 潮玩厂尾货仓
  {
    id: 'xiaoba',
    num: 7,
    name: '小八',
    siteId: 'toyfactory',
    gender: 'female',
    age: 1,
    neutered: true,
    trait: '软萌爱撒娇',
    sizeScale: 0.99,
    idle2Kind: 'loaf',
    sprites: makeCatSprites('xiaoba'),
    shyPetLines: ['小八轻轻蹭了一下你的指尖，乖巧得像团软云~', '小八眨着圆眼睛，安安静静让你顺毛~'],
    petLines: ['小八舒服得轻轻哼唧了一声，软乎乎的！', '小八眯着眼摇起小尾巴，黏糊糊地贴着你~'],
    feedLines: ['小八开心舔舔鼻尖，眼神亮晶晶地看着你~', '小八吃饱小鱼干后轻轻喵了一声致谢~'],
  },
  {
    id: 'naitang',
    num: 8,
    name: '奶糖',
    siteId: 'toyfactory',
    gender: 'female',
    age: 2,
    neutered: true,
    trait: '温柔爱蹭',
    sizeScale: 0.98,
    idle2Kind: 'loaf',
    sprites: makeCatSprites('naitang'),
    shyPetLines: ['温柔的奶糖轻轻靠过来，让你摸了摸脑袋~', '奶糖安安静静地眯起浅蓝眼睛，软甜治愈~'],
    petLines: ['奶糖轻轻舔了舔你的指尖，温柔得像融化的糖~', '奶糖发出细软的呼噜声，整只猫都软绵绵的~'],
    feedLines: ['奶糖斯文地吃完小鱼干，眼睛弯成了小月牙~', '奶糖蹭了蹭你的手背，记住你身上的暖意啦~'],
  },
  // Lv.5 科技园写字楼
  {
    id: 'zhima',
    num: 9,
    name: '芝麻',
    siteId: 'techpark',
    gender: 'male',
    age: 2,
    neutered: true,
    trait: '乖巧呼噜精',
    sizeScale: 1.0,
    idle2Kind: 'loaf',
    sprites: makeCatSprites('zhima'),
    shyPetLines: ['乖巧的芝麻轻轻靠过来，开心地让你顺了两下毛~', '芝麻轻轻甩着尾巴，慢条斯理地享受摸头~'],
    petLines: ['芝麻眯起绿眼睛，喉咙里咕噜咕噜响个不停~', '芝麻被你一摸就直往手心蹭，呼噜声软绵绵的！'],
    feedLines: ['芝麻利落地吃掉小鱼干，尾巴高高翘起表示满意！', '芝麻友好地用脸颊蹭了蹭你表示感谢~'],
  },
  {
    id: 'banban',
    num: 10,
    name: '半半',
    siteId: 'techpark',
    gender: 'female',
    age: 2,
    neutered: true,
    trait: '好奇宝宝',
    sizeScale: 0.99,
    idle2Kind: 'loaf',
    sprites: makeCatSprites('banban'),
    shyPetLines: ['半半歪着小花脸看你，小耳朵抖了抖~', '半半乖乖坐着让你顺了顺毛，发出轻呼噜~'],
    petLines: ['摸摸半半的小耳朵，它开心得直晃尾巴~', '半半笑眯眯地蹭着你的掌心，超粘人！'],
    feedLines: ['半半欢快地吃完小鱼干，一双亮眼笑眯眯的！', '半半晃着尾巴轻喵一声，记住你的好啦~'],
  },
  // Lv.6 青瓷古窑坡
  {
    id: 'momo',
    num: 11,
    name: '墨墨',
    siteId: 'kiln',
    gender: 'male',
    age: 3,
    neutered: true,
    trait: '温润暖男',
    sizeScale: 1.01,
    idle2Kind: 'lick',
    sprites: makeCatSprites('momo'),
    shyPetLines: ['温柔的墨墨乖巧低下头，开心地让你轻轻顺毛~', '墨墨慢悠悠眨了眨眼，自带午后的慵懒暖意~'],
    petLines: ['墨墨慢悠悠眯眼打呼噜，温柔又舒心~', '墨墨轻蹭着你的手心，一副很信赖你的模样~'],
    feedLines: ['墨墨优雅地吃完小鱼干，朝你轻点了点头！', '墨墨甩甩乌黑尾巴，满眼欢喜地望着你~'],
  },
  {
    id: 'quqi',
    num: 12,
    name: '曲奇',
    siteId: 'kiln',
    gender: 'female',
    age: 2,
    neutered: true,
    trait: '软乎乎贴贴怪',
    sizeScale: 1.0,
    idle2Kind: 'loaf',
    sprites: makeCatSprites('quqi'),
    shyPetLines: ['曲奇暖烘烘地靠着台面，乖乖给你摸了摸头~', '曲奇眨着暖棕色眼睛，轻声呼噜起来~'],
    petLines: ['摸摸曲奇暖烘烘的背毛，像晒透太阳的小毛毯！', '曲奇眯眼笑成一团小饼干，呼噜不停~'],
    feedLines: ['曲奇温温柔柔地蹭了蹭你，小鱼干合胃口极了！', '曲奇满足地舔完嘴角，眼睛里闪着小星星~'],
  },
  // Lv.7 花园小区
  {
    id: 'huajuan',
    num: 13,
    name: '花卷',
    siteId: 'apartment',
    gender: 'female',
    age: 2,
    neutered: true,
    trait: '甜妹撒娇精',
    sizeScale: 0.99,
    idle2Kind: 'loaf',
    sprites: makeCatSprites('huajuan'),
    shyPetLines: ['花卷轻巧地低下脑袋，好奇地蹭了蹭你~', '花卷小耳朵一动一动的，很享受轻柔摸头~'],
    petLines: ['花卷开心得小耳朵直抖，发出细细软软的呼噜声~', '花卷主动把脑袋往你手心钻，超撒娇！'],
    feedLines: ['花卷开心地吃完小鱼干，尾巴摇出小浪花！', '花卷蹭了蹭你的指尖，朝你甜甜地喵了一声~'],
  },
  {
    id: 'taxue',
    num: 14,
    name: '踏雪',
    siteId: 'apartment',
    gender: 'male',
    age: 1,
    neutered: true,
    trait: '欢脱小话痨',
    sizeScale: 1.0,
    idle2Kind: 'loaf',
    sprites: makeCatSprites('taxue'),
    shyPetLines: ['踏雪眨巴着亮绿大眼，乖巧地让你顺毛~', '踏雪踩了踩前爪，发出小小一声呼噜~'],
    petLines: ['摸到踏雪的痒痒肉啦，呼噜声超大声~', '踏雪开心得眯眼直笑，尾巴轻轻拍着地面！'],
    feedLines: ['踏雪兴高采烈地吃完小鱼干，神气地抬起头！', '踏雪朝你欢快地喵了一声，超喜欢你~'],
  },
  // Lv.8 影视城道具库
  {
    id: 'meiqiu',
    num: 15,
    name: '煤球',
    siteId: 'filmstudio',
    gender: 'male',
    age: 2,
    neutered: true,
    trait: '热情粘人包',
    sizeScale: 1.01,
    idle2Kind: 'loaf',
    sprites: makeCatSprites('meiqiu'),
    shyPetLines: ['煤球闪着琥珀大眼瞅了你一眼，乖乖让你摸~', '摸摸这团软乎乎的小黑云，暖呼呼的~'],
    petLines: ['黑亮亮的煤球大黄眼眯成缝，呼噜声暖进心里~', '煤球拿毛茸茸小脑袋轻轻顶着你的掌心！'],
    feedLines: ['煤球飞快吃光小鱼干，琥珀大眼亮晶晶地望着你~', '煤球满足地甩着黑尾巴，变得越来越粘人~'],
  },
  {
    id: 'tangyuan',
    num: 16,
    name: '汤圆',
    siteId: 'filmstudio',
    gender: 'female',
    age: 1,
    neutered: true,
    trait: '软糯小甜心',
    sizeScale: 0.98,
    idle2Kind: 'loaf',
    sprites: makeCatSprites('tangyuan'),
    shyPetLines: ['软糯的汤圆眨眨眼，轻轻靠过来让你摸头~', '汤圆甩着小尾巴，安安静静享受顺毛~'],
    petLines: ['汤圆笑得眉眼弯弯，像颗软糯糯的大汤圆！', '汤圆轻蹭着你的手背，呼噜声清甜治愈~'],
    feedLines: ['汤圆优雅地吃完小鱼干，举高尾巴向你致谢！', '汤圆吃得心花怒放，轻轻喵了一声~'],
  },
  // Lv.9 创意实木工坊
  {
    id: 'huzi',
    num: 17,
    name: '虎子',
    siteId: 'woodshop',
    gender: 'male',
    age: 4,
    neutered: true,
    trait: '憨厚大暖哥',
    sizeScale: 1.02,
    idle2Kind: 'loaf',
    sprites: makeCatSprites('huzi'),
    shyPetLines: ['威风的虎子稳稳坐着，大方让你摸了两下脑门~', '虎子眯着眼轻甩大尾巴，很有大哥风范~'],
    petLines: ['虎子拿毛茸茸大脑袋使劲顶你的掌心，超信任你~', '威风凛凛的虎子在你手下乖得直打呼噜！'],
    feedLines: ['虎子豪爽地吃掉小鱼干，朝你满意地喵了一声！', '虎子彻底认可你啦，尾巴高高扬起！'],
  },
  {
    id: 'maoqiu',
    num: 18,
    name: '毛球',
    siteId: 'woodshop',
    gender: 'female',
    age: 2,
    neutered: true,
    trait: '温柔小团子',
    sizeScale: 1.04,
    idle2Kind: 'loaf',
    sprites: makeCatSprites('maoqiu'),
    shyPetLines: ['蓬松的毛球软绵绵的，摸上去像一朵小云彩~', '毛球轻轻歪着脑袋，温柔地享受顺毛~'],
    petLines: ['满手都是软绵绵长毛，毛球舒服得直哼唧~', '毛球晃着蓬松大尾巴撒娇，温柔得不行~'],
    feedLines: ['毛球欢快地吃完小鱼干，轻轻蹭了蹭你~', '吃饱的毛球朝你柔柔喵了一声，超治愈~'],
  },
  // Lv.10 半山别墅区
  {
    id: 'xueqiu',
    num: 19,
    name: '雪球',
    siteId: 'villa',
    gender: 'female',
    age: 3,
    neutered: true,
    trait: '乖巧小天使',
    sizeScale: 1.02,
    idle2Kind: 'loaf',
    sprites: makeCatSprites('xueqiu'),
    shyPetLines: ['雪球优雅地微微低头，让你轻轻摸了摸耳朵~', '雪球像团微凉又柔软的雪花，安静讨人喜欢~'],
    petLines: ['雪球蓝黄眼睛亮晶晶的，温柔地蹭着你掌心~', '雪球舒服地眯起眼，发出细密轻柔的呼噜声~'],
    feedLines: ['雪球优雅地品尝完小鱼干，显然比罐头还香！', '雪球吃完后轻轻舔爪，对你露出了欢喜神色~'],
  },
  {
    id: 'yuanbao',
    num: 20,
    name: '元宝',
    siteId: 'villa',
    gender: 'male',
    age: 3,
    neutered: true,
    trait: '乐天小福星',
    sizeScale: 1.04,
    idle2Kind: 'loaf',
    sprites: makeCatSprites('yuanbao'),
    shyPetLines: ['金灿灿的元宝笑成一条缝，乖乖给你摸头~', '摸摸圆滚滚的元宝，心里暖洋洋的~'],
    petLines: ['元宝发出浑厚温暖的呼噜声，好运气悄悄涨起来啦！', '圆滚滚的元宝拿脸颊蹭着你，满眼欢喜~'],
    feedLines: ['元宝开心地吃完小鱼干，尾巴高高翘起！', '元宝吃饱后满足蹭手，欢喜地朝你喵了一声~'],
  },
];

export const CAT_BY_ID = Object.fromEntries(CAT_ROSTER.map((c) => [c.id, c]));

export function getCatsForSite(siteId) {
  return CAT_ROSTER.filter((c) => c.siteId === siteId);
}

/**
 * Unlocks stray cats ONLY after player has experienced first recycling sale / buyer visit!
 * Prevents showing cats on Day 1-2 when player has ¥0 and cannot buy dried fish.
 */
export function isCatSystemUnlocked(state) {
  if (!state || typeof state !== 'object') return false;
  if ((state.totalEarnedEver || 0) >= CAT_FEED_COST) return true;
  if (state.firstBuyerVisited && (state.money || 0) >= CAT_FEED_COST) return true;
  if (state.cats?.met && Object.keys(state.cats.met).length > 0) return true;
  return false;
}

// ============================================================================
// Hand-Curated Grounded Perches Across ALL 11 Scenes (v1.6.17 1px Ruler-Calibrated Edition)
// IRON RULES:
// 1. EVERY architectural ledge & ground spot declares its EXACT measured solid support [supportMinU, supportMaxU]
//    and 1px-measured top surface coordinate from the cleaned background art -> ZERO floating, ZERO overhang!
// 2. Narrow stone pillar caps are strictly `narrow: true` (upright 'sit' ONLY — NEVER loaf or belly flip!).
// 3. ZERO overlap with vines, potted plants, curbs/steps, iron fence spikes, ground clutter, or bag/mat work zones!
// ============================================================================
export const HOME_PERCHES = [
  // Solid left cream courtyard wall coping (exact coping top 0.274..0.281 -> v=0.279 flush, clear of roof eave!)
  { id: 'home_wall_left', u: 0.482, v: 0.279, supportMinU: 0.412, supportMaxU: 0.534, layer: 'wall', scale: 0.76, narrow: false, jitterX: 0, safeWithBuyer: true, safeWithOverflow: true },
  // Solid right courtyard wall coping above blue trash bin (exact coping top 0.265..0.272 -> v=0.270 flush, tucked inward!)
  { id: 'home_pillar_right', u: 0.900, v: 0.270, supportMinU: 0.846, supportMaxU: 0.975, layer: 'wall', scale: 0.74, narrow: false, jitterX: 4, safeWithBuyer: true, safeWithOverflow: true },
  // Clean open courtyard flagstones — front-left (clear of stacked cardboard & sack!)
  { id: 'home_yard_left', u: 0.215, v: 0.492, layer: 'ground', scale: 0.92, narrow: false, jitterX: 8, safeWithBuyer: true, safeWithOverflow: false },
  // Clean open courtyard flagstones — center (safe with buyer & lifted compact overflow!)
  { id: 'home_yard_center', u: 0.420, v: 0.458, layer: 'ground', scale: 0.92, narrow: false, jitterX: 8, safeWithBuyer: true, safeWithOverflow: true },
  // Clean open courtyard flagstones — inside gate (avoided when buyer or compact overflow active)
  { id: 'home_gate_front', u: 0.640, v: 0.474, layer: 'ground', scale: 0.92, narrow: false, jitterX: 8, safeWithBuyer: false, safeWithOverflow: false },
];

export const SITE_PERCHES = {
  // 100% 1px-measured grounded surfaces across all 10 cleaned backgrounds (41 scavenging spots + 6 home = 47 total!)

  // Lv.1 老居民楼 (4 spots): 3 plant-free sunlit white wall coping spots (vine ends <=0.378) + cleared right courtyard ground
  residential: [
    { id: 'res_wall_1', u: 0.450, v: 0.190, supportMinU: 0.390, supportMaxU: 0.822, layer: 'wall', scale: 0.86, narrow: false, jitterX: 6 },
    { id: 'res_wall_2', u: 0.618, v: 0.190, supportMinU: 0.390, supportMaxU: 0.822, layer: 'wall', scale: 0.86, narrow: false, jitterX: 6 },
    { id: 'res_wall_3', u: 0.782, v: 0.190, supportMinU: 0.390, supportMaxU: 0.825, layer: 'wall', scale: 0.86, narrow: false, jitterX: 4 },
    { id: 'res_ground_r', u: 0.826, v: 0.336, supportMinU: 0.768, supportMaxU: 0.905, layer: 'ground', scale: 0.90, narrow: false, jitterX: 4 },
  ],
  // Lv.2 大学城宿舍 (3 spots): Notice-board roof + 2 spots strictly ON raised sidewalk above curb!
  university: [
    { id: 'uni_board_roof', u: 0.703, v: 0.225, supportMinU: 0.630, supportMaxU: 0.776, layer: 'wall', scale: 0.80, narrow: false, jitterX: 0 },
    { id: 'uni_board_front', u: 0.688, v: 0.314, supportMinU: 0.615, supportMaxU: 0.772, layer: 'ground', scale: 0.88, narrow: false, jitterX: 6 },
    { id: 'uni_sidewalk_r', u: 0.835, v: 0.314, supportMinU: 0.775, supportMaxU: 0.908, layer: 'ground', scale: 0.88, narrow: false, jitterX: 4 },
  ],
  // Lv.3 商业街后巷 (3 spots): Centered left white wall (clear of left eave & right vine) + flat shutter roof + cleared wooden-door ground (ZERO AC unit!)
  commercial: [
    { id: 'com_wall_center', u: 0.292, v: 0.158, supportMinU: 0.210, supportMaxU: 0.405, layer: 'wall', scale: 0.84, narrow: false, jitterX: 16 },
    { id: 'com_roof_center', u: 0.685, v: 0.122, supportMinU: 0.598, supportMaxU: 0.768, layer: 'wall', scale: 0.76, narrow: false, jitterX: 14 },
    { id: 'com_door_ground', u: 0.828, v: 0.336, supportMinU: 0.768, supportMaxU: 0.905, layer: 'ground', scale: 0.92, narrow: false, jitterX: 4 },
  ],
  // Lv.4 潮玩厂尾货仓 (4 spots): 4 pure-ground spots strictly ON curved shopfront sidewalk above curb drop!
  toyfactory: [
    { id: 'toy_far_left', u: 0.190, v: 0.331, supportMinU: 0.120, supportMaxU: 0.275, layer: 'ground', scale: 0.86, narrow: false, jitterX: 4 },
    { id: 'toy_left_ground', u: 0.355, v: 0.335, supportMinU: 0.305, supportMaxU: 0.410, layer: 'ground', scale: 0.86, narrow: false, jitterX: 4 },
    { id: 'toy_door_ground', u: 0.650, v: 0.327, supportMinU: 0.590, supportMaxU: 0.735, layer: 'ground', scale: 0.90, narrow: false, jitterX: 6 },
    { id: 'toy_window_ground', u: 0.820, v: 0.319, supportMinU: 0.740, supportMaxU: 0.900, layer: 'ground', scale: 0.90, narrow: false, jitterX: 6 },
  ],
  // Lv.5 科技园写字楼 (3 spots): 3 pure-ground plaza spots (cleared left corner + green door threshold + right sunlit plaza)
  techpark: [
    { id: 'tec_left_ground', u: 0.168, v: 0.338, supportMinU: 0.105, supportMaxU: 0.245, layer: 'ground', scale: 0.88, narrow: false, jitterX: 4 },
    { id: 'tec_door_ground', u: 0.730, v: 0.272, supportMinU: 0.650, supportMaxU: 0.835, layer: 'ground', scale: 0.80, narrow: false, jitterX: 4 },
    { id: 'tec_plaza_right', u: 0.846, v: 0.334, supportMinU: 0.768, supportMaxU: 0.908, layer: 'ground', scale: 0.88, narrow: false, jitterX: 4 },
  ],
  // Lv.6 青瓷古窑坡 (5 spots): 3 grey-tile ridge beam spots + left doorway stone path + cleared sunlit right kiln courtyard
  kiln: [
    { id: 'kiln_wall_l', u: 0.248, v: 0.146, supportMinU: 0.196, supportMaxU: 0.585, layer: 'wall', scale: 0.82, narrow: false, jitterX: 4 },
    { id: 'kiln_wall_m', u: 0.395, v: 0.146, supportMinU: 0.196, supportMaxU: 0.585, layer: 'wall', scale: 0.82, narrow: false, jitterX: 4 },
    { id: 'kiln_wall_r', u: 0.538, v: 0.146, supportMinU: 0.196, supportMaxU: 0.585, layer: 'wall', scale: 0.82, narrow: false, jitterX: 4 },
    { id: 'kiln_ground_l', u: 0.165, v: 0.338, supportMinU: 0.105, supportMaxU: 0.228, layer: 'ground', scale: 0.86, narrow: false, jitterX: 4 },
    { id: 'kiln_ground_r', u: 0.826, v: 0.334, supportMinU: 0.765, supportMaxU: 0.905, layer: 'ground', scale: 0.92, narrow: false, jitterX: 6 },
  ],
  // Lv.7 花园小区 (5 spots): 4 flat green carport roof spots (1px flush!) + cleared shaded right carport concrete floor
  apartment: [
    { id: 'apt_shed_1', u: 0.205, v: 0.145, supportMinU: 0.135, supportMaxU: 0.865, layer: 'wall', scale: 0.84, narrow: false, jitterX: 4 },
    { id: 'apt_shed_2', u: 0.395, v: 0.145, supportMinU: 0.135, supportMaxU: 0.865, layer: 'wall', scale: 0.84, narrow: false, jitterX: 4 },
    { id: 'apt_shed_3', u: 0.595, v: 0.145, supportMinU: 0.135, supportMaxU: 0.865, layer: 'wall', scale: 0.84, narrow: false, jitterX: 4 },
    { id: 'apt_shed_4', u: 0.790, v: 0.145, supportMinU: 0.135, supportMaxU: 0.865, layer: 'wall', scale: 0.84, narrow: false, jitterX: 4 },
    { id: 'apt_ground_r', u: 0.782, v: 0.332, supportMinU: 0.708, supportMaxU: 0.860, layer: 'ground', scale: 0.90, narrow: false, jitterX: 4 },
  ],
  // Lv.8 影视城道具库 (3 spots): Centered clean sunlit wall + left-center stone floor (in front of small wooden prop crate) + double-door stone floor
  filmstudio: [
    { id: 'film_wall_clean', u: 0.390, v: 0.166, supportMinU: 0.280, supportMaxU: 0.500, layer: 'wall', scale: 0.88, narrow: false, jitterX: 10 },
    { id: 'film_left_floor', u: 0.365, v: 0.336, supportMinU: 0.295, supportMaxU: 0.435, layer: 'ground', scale: 0.92, narrow: false, jitterX: 6 },
    { id: 'film_door_floor', u: 0.705, v: 0.334, supportMinU: 0.635, supportMaxU: 0.775, layer: 'ground', scale: 0.94, narrow: false, jitterX: 8 },
  ],
  // Lv.9 创意实木工坊 (6 spots): 4 flat wooden roof spots (1px flush, ZERO cloth awning!) + 2 cleared sunlit courtyard floor spots
  woodshop: [
    { id: 'wood_roof_1', u: 0.215, v: 0.123, supportMinU: 0.155, supportMaxU: 0.765, layer: 'wall', scale: 0.78, narrow: false, jitterX: 4 },
    { id: 'wood_roof_2', u: 0.385, v: 0.123, supportMinU: 0.155, supportMaxU: 0.765, layer: 'wall', scale: 0.78, narrow: false, jitterX: 4 },
    { id: 'wood_roof_3', u: 0.555, v: 0.123, supportMinU: 0.155, supportMaxU: 0.765, layer: 'wall', scale: 0.78, narrow: false, jitterX: 4 },
    { id: 'wood_roof_4', u: 0.715, v: 0.123, supportMinU: 0.155, supportMaxU: 0.765, layer: 'wall', scale: 0.78, narrow: false, jitterX: 4 },
    { id: 'wood_window_floor', u: 0.618, v: 0.334, supportMinU: 0.545, supportMaxU: 0.740, layer: 'ground', scale: 0.94, narrow: false, jitterX: 8 },
    { id: 'wood_door_floor', u: 0.812, v: 0.334, supportMinU: 0.745, supportMaxU: 0.875, layer: 'ground', scale: 0.94, narrow: false, jitterX: 6 },
  ],
  // Lv.10 半山别墅区 (4 spots): 2 symmetric European stone gate pillar caps (strictly sit-only!) + left rose corner & cleared right rose stone driveway
  villa: [
    { id: 'vil_pillar_l', u: 0.360, v: 0.186, supportMinU: 0.332, supportMaxU: 0.388, layer: 'wall', scale: 0.72, narrow: true, jitterX: 0 },
    { id: 'vil_pillar_r', u: 0.637, v: 0.186, supportMinU: 0.608, supportMaxU: 0.665, layer: 'wall', scale: 0.72, narrow: true, jitterX: 0 },
    { id: 'vil_left_ground', u: 0.168, v: 0.338, supportMinU: 0.105, supportMaxU: 0.235, layer: 'ground', scale: 0.86, narrow: false, jitterX: 4 },
    { id: 'vil_rose_ground', u: 0.800, v: 0.332, supportMinU: 0.710, supportMaxU: 0.890, layer: 'ground', scale: 0.92, narrow: false, jitterX: 8 },
  ],
};

export function getPoseMaxAspectRatio(catDef, poseKey) {
  if (poseKey === 'belly') return 1.71;
  if (poseKey === 'idle2') return catDef?.idle2Kind === 'lick' ? 1.05 : 1.48;
  if (poseKey === 'walk') return 1.13;
  return 0.96; // 'sit'
}

// Verified visual-mass-calibrated height table (CSS px on 414px logical stage)
// Ensures every cat's sit, idle2 (loaf/lick), walk, and belly share identical physical head & body scale!
export function getPoseBaseHeightPx(catDef, poseKey) {
  const rigH = catDef?.id ? CAT_RIG_DATA[catDef.id]?.[poseKey]?.h : null;
  if (typeof rigH === 'number' && rigH > 0) return rigH;
  if (poseKey === 'belly') return 42;
  if (poseKey === 'idle2') return catDef?.idle2Kind === 'lick' ? 53 : 37;
  if (poseKey === 'walk') return 50;
  return 58; // 'sit'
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
 * Returns null if currently obstructed (mathematically guarantees ZERO overlap with HUD, event strip,
 * ground mat, bag/tricycle grid, bottom bar, NPC buyer, or lifted overflow!).
 */
export function resolvePerchLayout(sceneKind, perch, catDef, poseKey, layout, jitterRatio = 0) {
  if (!perch || !catDef) return null;
  const baseH = getPoseBaseHeightPx(catDef, poseKey);
  const heightPx = Math.round(baseH * (catDef.sizeScale || 1) * (perch.scale || 1));
  const jx = Math.round((Number(jitterRatio) || 0) * (perch.jitterX || 0));

  if (sceneKind === 'home') {
    const { skyPad = 0, buyerHere = false, overflowCompact = false } = layout || {};
    if (buyerHere && !perch.safeWithBuyer) return null;
    if (overflowCompact && !perch.safeWithOverflow) return null;
    if (perch.narrow && poseKey !== 'sit') return null;
    const pt = mapHomeBgPoint(perch.u, perch.v, skyPad);
    let finalH = heightPx;
    let x = Math.round(pt.x + jx);
    if (typeof perch.supportMinU === 'number' && typeof perch.supportMaxU === 'number') {
      const supL = mapHomeBgPoint(perch.supportMinU, perch.v, skyPad).x;
      const supR = mapHomeBgPoint(perch.supportMaxU, perch.v, skyPad).x;
      const supW = Math.max(12, supR - supL);
      const ar = getPoseMaxAspectRatio(catDef, poseKey);
      if (perch.narrow) {
        x = Math.round(pt.x);
      } else {
        const halfFactor = poseKey === 'idle2' ? 0.48 : 0.40;
        let bodyHalfW = finalH * ar * halfFactor;
        if (bodyHalfW * 2 > supW) {
          const fitScale = supW / (bodyHalfW * 2);
          if (fitScale < 0.78) return null;
          finalH = Math.max(24, Math.floor(finalH * fitScale));
          bodyHalfW = finalH * ar * halfFactor;
        }
        const minSafeX = Math.ceil(supL + bodyHalfW);
        const maxSafeX = Math.floor(supR - bodyHalfW);
        x = minSafeX <= maxSafeX ? Math.max(minSafeX, Math.min(maxSafeX, x)) : Math.round((supL + supR) / 2);
      }
    }
    const maxSafeBottom = overflowCompact ? skyPad + 332 : skyPad + 372;
    if (pt.y > maxSafeBottom) return null;
    if (x < 30 || x > 384) return null;
    return { x, bottomY: Math.round(pt.y), heightPx: finalH, narrow: !!perch.narrow, layer: perch.layer || 'ground' };
  }

  // Scavenging scene ('junkyard')
  const {
    stageW = 414,
    stageH = 736,
    skyPad = 0,
    hasEventStrip = false,
    dynamicGroundTop = 218,
    groundBot = 360,
    groundGridBot = groundBot,
    dynamicBagTop = 454,
    bagVisTop = 400,
    containerTier = 1,
  } = layout || {};

  if (perch.kind === 'midlane') {
    // Open spotless sunlit pavement BETWEEN the ground grid and the bag/tricycle!
    const isCenterSpot = perch.side === 'center' || perch.side === 'center_l' || perch.side === 'center_r';
    // Measured exact alpha-silhouette flank top clearance for every container tier T1..T6:
    // T1 vest bag & T2 woven sack curve inward at the upper shoulders, leaving spotless open concrete at x=50/364!
    // T3 wire cart is full-width to bagVisTop; T4..T6 tricycles have narrow center handlebars with open flanks!
    const flankCeilingByTier = {
      1: dynamicBagTop - 30,
      2: dynamicBagTop - 25,
      3: bagVisTop - 4,
      4: Math.max(bagVisTop + 16, dynamicBagTop - 24),
      5: Math.max(bagVisTop + 16, dynamicBagTop - 16),
      6: Math.max(bagVisTop + 16, dynamicBagTop - 41),
    };
    const ceilingY = isCenterSpot
      ? bagVisTop - 4
      : (flankCeilingByTier[containerTier] ?? bagVisTop - 4);
    const topFloorY = isCenterSpot ? groundBot : groundGridBot;
    const availH = ceilingY - 2 - (topFloorY + 4);
    if (availH < 34) return null; // Zero overlap guaranteed!
    const fitH = Math.min(heightPx, Math.floor(availH));
    const minBottomY = topFloorY + fitH + 4;
    const maxBottomY = ceilingY - 2;
    const baseX =
      perch.side === 'left'
        ? 50
        : perch.side === 'right'
          ? 364
          : perch.side === 'center_l'
            ? 148
            : perch.side === 'center_r'
              ? 266
              : 207;
    const x = Math.max(38, Math.min(stageW - 38, Math.round(baseX + jx)));
    const bottomY = Math.round((minBottomY + maxBottomY) / 2);
    return { x, bottomY, heightPx: fitH, narrow: false, layer: 'midlane' };
  }

  if (perch.kind === 'lower_corner') {
    // Clean sunlit pavement in bottom-left / bottom-right corners flanking curved T1 vest bag & T2 woven sack!
    if (containerTier > 2) return null; // T3..T6 have wide square cart/tricycle frames
    const isT2Sack = containerTier === 2;
    // T2 woven sack flares wider at lower corners -> keep cats compact, outward, and grounded with zero inward drift!
    const cornerHeightPx = isT2Sack ? Math.round(baseH * (catDef.sizeScale || 1) * 0.72) : heightPx;
    const bottomBarTop = stageH - 72; // clear above bottom [收工回家]/[翻找] bar
    const bottomY = isT2Sack
      ? Math.min(bottomBarTop - 2, stageH - 74)
      : Math.min(bottomBarTop - 6, Math.max(groundBot + cornerHeightPx + 140, stageH - 80));
    if (bottomY - cornerHeightPx < groundBot + 16) return null;
    const baseX = isT2Sack ? (perch.side === 'left' ? 31 : 383) : perch.side === 'left' ? 40 : 374;
    const cornerJx = isT2Sack ? 0 : jx;
    const x = Math.max(29, Math.min(stageW - 29, Math.round(baseX + cornerJx)));
    return { x, bottomY: Math.round(bottomY), heightPx: cornerHeightPx, narrow: isT2Sack, layer: 'ground' };
  }

  // Solid architectural ledge (wall / roof / awning / pillar / beam) with STRICT horizontal support-span enforcement!
  if (perch.narrow && poseKey !== 'sit') return null;
  const pt = mapJunkyardBgPoint(perch.u, perch.v, stageW, stageH);
  let x = Math.round(pt.x + jx);
  const maxY = dynamicGroundTop - 2;
  if (pt.y > maxY) return null;
  // Event strip sits centered horizontally (x ≈ 72..342); side perches outside x ∈ [60, 354] only clear top HUD (48px)!
  const underEventStrip = hasEventStrip && x > 56 && x < stageW - 56;
  const minTopY = skyPad + (underEventStrip ? 76 : 48);
  const availH = Math.floor(pt.y - minTopY);
  const minAcceptableH = Math.max(26, Math.round(heightPx * 0.74));
  if (availH < minAcceptableH) return null;
  let finalH = Math.min(heightPx, availH);

  // Enforce ZERO edge overhang against measured solid surface span [supportMinU, supportMaxU] (clipped to visible screen)!
  if (typeof perch.supportMinU === 'number' && typeof perch.supportMaxU === 'number') {
    const rawSupL = mapJunkyardBgPoint(perch.supportMinU, perch.v, stageW, stageH).x;
    const rawSupR = mapJunkyardBgPoint(perch.supportMaxU, perch.v, stageW, stageH).x;
    const supL = Math.max(6, rawSupL);
    const supR = Math.min(stageW - 6, rawSupR);
    const supW = supR - supL;
    if (supW < 18) return null;
    const ar = getPoseMaxAspectRatio(catDef, poseKey);
    if (perch.narrow) {
      x = Math.round(pt.x);
    } else {
      const halfFactor = poseKey === 'idle2' ? 0.48 : 0.40;
      let bodyHalfW = finalH * ar * halfFactor;
      if (bodyHalfW * 2 > supW) {
        const fitScale = supW / (bodyHalfW * 2);
        if (fitScale < 0.78) return null;
        finalH = Math.max(24, Math.floor(finalH * fitScale));
        bodyHalfW = finalH * ar * halfFactor;
      }
      const minSafeX = Math.ceil(supL + bodyHalfW);
      const maxSafeX = Math.floor(supR - bodyHalfW);
      x = minSafeX <= maxSafeX ? Math.max(minSafeX, Math.min(maxSafeX, x)) : Math.round((supL + supR) / 2);
    }
  }
  const catHalfW = Math.ceil((finalH * getPoseMaxAspectRatio(catDef, poseKey)) * 0.5);
  if (x - catHalfW < 4 || x + catHalfW > stageW - 4) return null;

  return { x, bottomY: Math.round(pt.y), heightPx: finalH, narrow: !!perch.narrow, layer: perch.layer || 'wall' };
}

// ============================================================================
// Persistent State Schema, Legacy v1.6.7 Migration & Sanitization
// ============================================================================
export function createDefaultCatState() {
  return {
    met: {},          // catId -> { metDay, metSiteId, affinity(0..10), feeds, pets, lastFedDay, lastPetLogDay, giftsGiven, warmGiftIds[], logs[] }
    dailySite: {},    // siteId -> { day, spawns: [{ catId, perchId, initPose, flip, jitter }] }
    dugSitesToday: { day: 0, siteIds: [] }, // Sites where player actually clicked 翻找 today (cats only appear after digging!)
    dailyCatRoll: { day: 0, activeSiteId: null, hasCatToday: false }, // At most ONE site per day rolls/spawns stray cats (ZERO map-hop farming!)
    siteDryStreak: 0, // Consecutive outing days with 0 street cats (pity at 4 dry days)
    courtyard: {
      stamp: '',
      visitors: [],   // [{ catId, perchId, initPose, flip, jitter, gift: null | { kind, itemId?, warmGiftId?, fromSiteId? } }]
    },
    lastCasualCourtyardDay: 0, // At most 1 casual (non-gift) courtyard visit per day
    pendingGifts: [], // [{ catId, fromSiteId, earnedDay, earnedPhase, preRolledGift? }]
    feedDryStreak: 0,
    totalFeedsEver: 0,
    totalGiftsReceived: 0,
    firstUnlockSeen: false,
    skipFeedConfirm: false,
  };
}

function pushCatLog(rec, entry) {
  if (!rec) return;
  if (!Array.isArray(rec.logs)) rec.logs = [];
  rec.logs.unshift({
    day: Math.max(1, Math.floor(Number(entry.day) || 1)),
    tod: entry.tod === '清晨' || entry.tod === '傍晚' ? entry.tod : '',
    kind: String(entry.kind || 'note'),
    text: String(entry.text || ''),
    icon: entry.icon ? String(entry.icon) : '',
  });
  if (rec.logs.length > 36) rec.logs.length = 36;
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
    const catDef = CAT_BY_ID[cid];
    if (!catDef || !rec || typeof rec !== 'object' || Array.isArray(rec)) continue;
    const feeds = Math.max(0, Math.floor(Number(rec.feeds) || 0));
    const pets = Math.max(0, Math.floor(Number(rec.pets) || 0));
    const rawAff = rec.affinity !== undefined ? Number(rec.affinity) : feeds;
    const affinity = Math.max(0, Math.min(CAT_MAX_AFFINITY, Number.isFinite(rawAff) ? Math.floor(rawAff) : Math.min(CAT_MAX_AFFINITY, feeds)));
    // Drop legacy v1.6.7 passive-seen ghost entries (0 feeds, 0 pets, 0 affinity, no logs)
    if (feeds === 0 && pets === 0 && affinity === 0 && (!Array.isArray(rec.logs) || rec.logs.length === 0)) {
      continue;
    }
    const metDay = Math.max(1, Math.floor(Number(rec.metDay) || 1));
    const metSiteId = typeof rec.metSiteId === 'string' && LOCATIONS.some((l) => l.id === rec.metSiteId) ? rec.metSiteId : catDef.siteId;
    const warmGiftIds = Array.isArray(rec.warmGiftIds) ? rec.warmGiftIds.filter((gid) => !!WARM_GIFT_BY_ID[gid]) : [];
    let logs = Array.isArray(rec.logs)
      ? rec.logs
          .filter((l) => l && typeof l.text === 'string' && l.text.trim())
          .slice(0, 36)
          .map((l) => ({
            day: Math.max(1, Math.floor(Number(l.day) || metDay)),
            tod: l.tod === '清晨' || l.tod === '傍晚' ? l.tod : '',
            kind: String(l.kind || 'note'),
            text: l.text.trim(),
            icon: typeof l.icon === 'string' ? l.icon : '',
          }))
      : [];

    // Seamless migration from v1.6.7 saves that had no chronicle logs yet!
    if (logs.length === 0) {
      const locName = LOCATIONS.find((l) => l.id === metSiteId)?.name || '街区';
      logs.push({
        day: metDay,
        tod: '',
        kind: 'meet',
        text: `在${locName}第一次遇见了${catDef.name}。`,
        icon: '',
      });
      if (rec.keepsakeDay > 0) {
        const legacyGift = WARM_GIFT_BY_ID[`ks_${cid}`] || CAT_WARM_GIFTS[0];
        if (legacyGift && !warmGiftIds.includes(legacyGift.id)) warmGiftIds.push(legacyGift.id);
        if (legacyGift) {
          logs.unshift({
            day: Math.max(1, Math.floor(Number(rec.keepsakeDay) || metDay)),
            tod: rec.keepsakeTod === '清晨' || rec.keepsakeTod === '傍晚' ? rec.keepsakeTod : '傍晚',
            kind: 'gift_warm',
            text: legacyGift.story.replace('{cat}', catDef.name),
            icon: legacyGift.icon,
          });
        }
      }
    }

    cleanMet[cid] = {
      metDay,
      metSiteId,
      affinity,
      feeds,
      pets: Math.max(0, Math.floor(Number(rec.pets) || 0)),
      lastFedDay: Math.max(0, Math.floor(Number(rec.lastFedDay) || 0)),
      lastPetLogDay: Math.max(0, Math.floor(Number(rec.lastPetLogDay) || 0)),
      giftsGiven: Math.max(0, Math.floor(Number(rec.giftsGiven) || 0)),
      warmGiftIds,
      logs,
    };
  }
  c.met = cleanMet;

  if (!c.dailySite || typeof c.dailySite !== 'object' || Array.isArray(c.dailySite)) c.dailySite = {};
  for (const [sId, entry] of Object.entries(c.dailySite)) {
    const pPool = SITE_PERCHES[sId];
    if (!pPool || !entry || !Array.isArray(entry.spawns)) continue;
    entry.spawns.forEach((sp) => {
      if (!sp) return;
      const pObj = pPool.find((p) => p.id === sp.perchId);
      if (pObj?.narrow && sp.initPose !== 'sit') {
        sp.initPose = 'sit';
      }
    });
  }
  if (!c.dugSitesToday || typeof c.dugSitesToday !== 'object' || Array.isArray(c.dugSitesToday)) {
    c.dugSitesToday = { day: 0, siteIds: [] };
  }
  c.dugSitesToday = {
    day: Math.max(0, Math.floor(Number(c.dugSitesToday.day) || 0)),
    siteIds: Array.isArray(c.dugSitesToday.siteIds)
      ? Array.from(
          new Set(c.dugSitesToday.siteIds.filter((s) => typeof s === 'string' && LOCATIONS.some((l) => l.id === s)))
        )
      : [],
  };
  if (!c.dailyCatRoll || typeof c.dailyCatRoll !== 'object' || Array.isArray(c.dailyCatRoll)) {
    c.dailyCatRoll = { day: 0, activeSiteId: null, hasCatToday: false };
  }
  c.dailyCatRoll = {
    day: Math.max(0, Math.floor(Number(c.dailyCatRoll.day) || 0)),
    activeSiteId: typeof c.dailyCatRoll.activeSiteId === 'string' ? c.dailyCatRoll.activeSiteId : null,
    hasCatToday: !!c.dailyCatRoll.hasCatToday,
  };
  c.siteDryStreak = Number.isFinite(Number(c.siteDryStreak)) && Number(c.siteDryStreak) >= 0 ? Math.min(20, Math.floor(Number(c.siteDryStreak))) : 0;
  c.lastCasualCourtyardDay = Math.max(0, Math.floor(Number(c.lastCasualCourtyardDay) || 0));
  if (!c.courtyard || typeof c.courtyard !== 'object' || Array.isArray(c.courtyard)) {
    c.courtyard = { stamp: '', visitors: [] };
  }
  if (!Array.isArray(c.courtyard.visitors)) c.courtyard.visitors = [];
  c.courtyard.visitors = c.courtyard.visitors.filter((v) => v && CAT_BY_ID[v.catId]);
  c.courtyard.visitors.forEach((v) => {
    const pObj = HOME_PERCHES.find((p) => p.id === v.perchId);
    if (pObj?.narrow && v.initPose !== 'sit') {
      v.initPose = 'sit';
    }
  });

  if (!Array.isArray(c.pendingGifts)) c.pendingGifts = [];
  c.pendingGifts = c.pendingGifts.filter((g) => g && CAT_BY_ID[g.catId]).slice(0, 4);

  c.feedDryStreak = Number.isFinite(Number(c.feedDryStreak)) && Number(c.feedDryStreak) >= 0 ? Math.min(20, Math.floor(Number(c.feedDryStreak))) : 0;
  c.totalFeedsEver = Number.isFinite(Number(c.totalFeedsEver)) && Number(c.totalFeedsEver) >= 0 ? Math.floor(Number(c.totalFeedsEver)) : 0;
  c.totalGiftsReceived = Number.isFinite(Number(c.totalGiftsReceived)) && Number(c.totalGiftsReceived) >= 0 ? Math.floor(Number(c.totalGiftsReceived)) : 0;
  c.firstUnlockSeen = !!c.firstUnlockSeen;
  c.skipFeedConfirm = !!c.skipFeedConfirm;
  return c;
}

function pickRandom(arr, rng = Math.random) {
  if (!arr || arr.length === 0) return null;
  return arr[Math.floor(rng() * arr.length)];
}

function pickInitialPoseForPerch(perch, rng = Math.random) {
  // NEVER spawn belly-up on any wall/roof/awning/pillar! Belly is strictly earned on open ground!
  // On narrow spots & lower corners flanking bags, stick to cozy sit / loaf (idle2) so cats never look like walking into bags!
  // On narrow pillar caps & compact boxes, always perch in upright 'sit' so tail/body never overhangs the edges!
  if (perch?.narrow) {
    return 'sit';
  }
  if (perch?.layer === 'wall' || perch?.kind === 'lower_corner') {
    return pickRandom(['sit', 'sit', 'idle2', 'idle2'], rng) || 'sit';
  }
  return pickRandom(['sit', 'sit', 'idle2', 'walk'], rng) || 'sit';
}

export function markSiteDugToday(state, siteId) {
  if (!state || !siteId) return;
  const cs = ensureCatState(state);
  const day = state.day || 1;
  if (cs.dugSitesToday.day !== day) {
    cs.dugSitesToday = { day, siteIds: [siteId] };
  } else if (!cs.dugSitesToday.siteIds.includes(siteId)) {
    cs.dugSitesToday.siteIds.push(siteId);
  }
}

export function hasDugSiteToday(state, siteId) {
  if (!state || !siteId) return false;
  const cs = ensureCatState(state);
  const day = state.day || 1;
  return cs.dugSitesToday.day === day && cs.dugSitesToday.siteIds.includes(siteId);
}

// ============================================================================
// Scavenging Site Daily Spawn (Unlocked ONLY after first buyer visit/income!)
// Holistic Cat Pacing Architecture (v1.6.15 — Instant Presence + 100% Decoupled from Special Events):
// 1. Instant Frame-0 Presence: Cats are ALREADY lounging naturally on their perches the moment you enter a site
//    (ZERO sudden mid-dig pop-in out of thin air!).
// 2. Strict Global 1-Roll / Day Cap: Across ALL 10 maps, only the FIRST site you enter today executes today's
//    neighborhood cat roll (map-hopping to peek other sites or splitting digs across maps yields ZERO extra cats!).
// 3. Plan 2 Earlier-Map Catch-Up (NO Special-Event Coupling):
//    - Returning to an earlier map (reqLevel < state.level) that still has unfamiliar (<3/10) residents:
//      60% encounter chance (80% at dry=3, 100% at dry>=4 pity), spawning 1 or 2 cats randomly
//      (60% chance of BOTH cats together when both are <3/10, rising to 75% on pity!).
//    - Normal frontier outing (or already-familiar map): ~35.7% everyday Easter-egg cadence
//      (18/30/45/70/100%, strict <=4 dry days), spawning 1 or 2 cats randomly (30% both normally,
//      42% at dry=3, 60% on dry>=4 pity!).
// 4. Smart Resident Weighting: When 1 cat spawns, prefers unmet / <3/10 resident (~78%).
// ============================================================================
export function ensureSiteCatsForToday(state, siteId, layout = null, rng = Math.random) {
  const cs = ensureCatState(state);
  if (!isCatSystemUnlocked(state)) return [];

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

  // Strict global 1-roll / 1-cat-site per day cap (ZERO map-hopping farm, ZERO special-event coupling!)
  if (cs.dailyCatRoll.day === day && cs.dailyCatRoll.activeSiteId !== siteId) {
    cs.dailySite[siteId] = { day, spawns: [] };
    return [];
  }

  let count = 0;
  const dry = cs.siteDryStreak || 0;
  const siteLoc = LOCATIONS.find((l) => l.id === siteId);
  const isEarlierMapReturn = !!siteLoc && (siteLoc.reqLevel || 1) < (state.level || 1);
  const unfamiliarCount = residents.filter((c) => (cs.met[c.id]?.affinity || 0) < CAT_COURTYARD_MIN_AFFINITY).length;

  if (!cs.firstUnlockSeen && Object.keys(cs.met).length === 0) {
    // First real dig right after cats unlock guarantees a welcoming encounter (random 1 or 2 cats!)
    count = rng() < 0.30 ? Math.min(2, residents.length) : 1;
    cs.firstUnlockSeen = true;
    cs.siteDryStreak = 0;
  } else if (isEarlierMapReturn && unfamiliarCount > 0) {
    // Plan 2: Returning to an earlier map whose resident(s) are still <3/10 gets a friendly 60% catch-up chance
    // (100% decoupled from special events!) plus generous random 1~2 cat dual appearances!
    const returnChance = dry >= 4 ? 1.0 : dry === 3 ? 0.80 : 0.60;
    if (rng() < returnChance) {
      const doubleChance =
        unfamiliarCount >= 2
          ? dry >= 4
            ? 0.75
            : 0.60
          : dry >= 4
            ? 0.55
            : 0.35;
      count = rng() < doubleChance ? Math.min(2, residents.length) : 1;
      cs.siteDryStreak = 0;
    } else {
      count = 0;
      cs.siteDryStreak = dry + 1;
    }
  } else {
    // Normal frontier outing: occasional cozy Easter-egg rhythm (~35.7% of outing days, strict <=4 dry days)
    // Spawns 1 or 2 cats randomly, with boosted 2-cat chance on high dry streaks / 4-day pity!
    const appearChance = dry >= 4 ? 1.0 : dry === 3 ? 0.70 : dry === 2 ? 0.45 : dry === 1 ? 0.30 : 0.18;
    if (rng() < appearChance) {
      const doubleChance = dry >= 4 ? 0.60 : dry === 3 ? 0.42 : 0.30;
      count = rng() < doubleChance ? Math.min(2, residents.length) : 1;
      cs.siteDryStreak = 0;
    } else {
      count = 0;
      cs.siteDryStreak = dry + 1;
    }
  }

  cs.dailyCatRoll = {
    day,
    activeSiteId: count > 0 ? siteId : null,
    hasCatToday: count > 0,
  };

  if (count === 0) {
    cs.dailySite[siteId] = { day, spawns: [] };
    return [];
  }

  const validPerches = layout
    ? perches.filter(
        (p) =>
          resolvePerchLayout('junkyard', p, residents[0], 'sit', layout, 0) !== null ||
          resolvePerchLayout('junkyard', p, residents[0], 'idle2', layout, 0) !== null
      )
    : perches;
  const usablePerches = validPerches.length > 0 ? validPerches : perches;

  // Smart Resident Selection: when spawning 1 cat, gently prioritize unmet or <3/10 unfamiliar residents (~78%)
  // so players naturally meet & befriend both cats of a site instead of repeatedly seeing only one!
  let pickedCats = [];
  if (count >= residents.length) {
    pickedCats = [...residents].sort(() => rng() - 0.5).slice(0, count);
  } else {
    const weights = residents.map((c) => {
      const rec = cs.met[c.id];
      if (!rec) return 3.6; // Unmet resident gets strong priority
      if ((rec.affinity || 0) < CAT_COURTYARD_MIN_AFFINITY) return 2.8; // Still needs feeds to reach 3/10 courtyard unlock
      return 1.0; // Already visits courtyard
    });
    const sumW = weights.reduce((a, b) => a + b, 0);
    let roll = rng() * sumW;
    let first = residents[0];
    for (let i = 0; i < residents.length; i++) {
      roll -= weights[i];
      if (roll <= 0) {
        first = residents[i];
        break;
      }
    }
    pickedCats = [first];
  }
  const shuffledCats = pickedCats;
  const usedPerches = new Set();
  const chosenPts = [];
  const approxPerchPt = (p) => {
    if (layout) {
      const b = resolvePerchLayout('junkyard', p, residents[0], 'sit', layout, 0);
      if (b) return { x: b.x, y: b.bottomY };
    }
    if (p.kind === 'midlane') {
      const x = p.side === 'left' ? 52 : p.side === 'right' ? 362 : p.side === 'center_l' ? 148 : p.side === 'center_r' ? 266 : 207;
      return { x, y: 400 };
    }
    if (p.kind === 'lower_corner') return { x: p.side === 'left' ? 40 : 374, y: 656 };
    return mapJunkyardBgPoint(p.u, p.v, 414, 736);
  };
  const spawns = [];

  for (const cat of shuffledCats) {
    let avail = usablePerches.filter((p) => {
      if (usedPerches.has(p.id)) return false;
      const pt = approxPerchPt(p);
      return chosenPts.every((o) => Math.hypot(o.x - pt.x, o.y - pt.y) >= 76);
    });
    if (!avail.length) avail = usablePerches.filter((p) => !usedPerches.has(p.id));
    if (!avail.length) break;
    const p = pickRandom(avail, rng);
    usedPerches.add(p.id);
    chosenPts.push(approxPerchPt(p));
    let initPose = pickInitialPoseForPerch(p, rng);
    if (layout && !resolvePerchLayout('junkyard', p, cat, initPose, layout, 0)) {
      initPose = resolvePerchLayout('junkyard', p, cat, 'idle2', layout, 0) ? 'idle2' : 'sit';
    }
    spawns.push({
      catId: cat.id,
      perchId: p.id,
      initPose,
      flip: rng() < 0.45,
      jitter: Number(((rng() * 2 - 1) * 0.85).toFixed(2)),
    });
  }

  cs.dailySite[siteId] = { day, spawns };
  return spawns;
}

// ============================================================================
// Home Courtyard Visitors & Delayed Gratitude Delivery
// STRICT RULE: ONLY familiar cats (met AND affinity >= 3) EVER visit your Home Courtyard!
// ============================================================================
export function getFamiliarCourtyardCats(state) {
  const cs = ensureCatState(state);
  return CAT_ROSTER.filter((c) => {
    const rec = cs.met[c.id];
    return !!(rec && (rec.affinity || 0) >= CAT_COURTYARD_MIN_AFFINITY);
  });
}

function buildGratitudeGiftForCat(state, catId, fromSiteId, rng = Math.random) {
  const cs = ensureCatState(state);
  const rec = cs.met[catId] || {};
  const catDef = CAT_BY_ID[catId];
  const lv = Math.max(1, state.level || 1);
  const aff = rec.affinity || 0;

  // Decoupled cozy warm keepsake roll (~32% when affinity >= 4, ~22% on first delivery at 3)
  // ANY cat can bring ANY cozy warm keepsake from the shared pool!
  const warmChance = aff >= 6 ? 0.34 : aff >= 4 ? 0.28 : 0.22;
  if (rng() < warmChance) {
    const sentByThisCat = new Set(rec.warmGiftIds || []);
    const allOwnedEver = new Set();
    for (const r of Object.values(cs.met)) {
      (r.warmGiftIds || []).forEach((gid) => allOwnedEver.add(gid));
    }
    // Prefer fresh keepsakes not yet seen anywhere, then ones this cat hasn't sent yet, then full pool
    const freshGlobal = CAT_WARM_GIFTS.filter((g) => !allOwnedEver.has(g.id));
    const freshForCat = CAT_WARM_GIFTS.filter((g) => !sentByThisCat.has(g.id));
    const pool = freshGlobal.length > 0 ? freshGlobal : freshForCat.length > 0 ? freshForCat : CAT_WARM_GIFTS;
    const pickedGift = pickRandom(pool, rng) || CAT_WARM_GIFTS[0];
    return {
      kind: 'keepsake',
      warmGiftId: pickedGift.id,
      fromSiteId: fromSiteId || catDef?.siteId || 'residential',
    };
  }

  // Practical high-value reward (~60% Scratch Card, ~40% Mystery Box; higher affinity gently boosts tier!)
  const tierBoost = aff >= 10 ? 2 : aff >= 6 ? 1 : 0;
  const effLv = lv + tierBoost;
  if (rng() < 0.60) {
    const itemId = effLv >= 7 ? 'scratch_t3' : effLv >= 3 ? 'scratch_t2' : 'scratch_t1';
    return {
      kind: 'scratch',
      itemId,
      fromSiteId: fromSiteId || catDef?.siteId || 'residential',
    };
  }
  const itemId = effLv >= 8 ? 'mystery_t3' : effLv >= 4 ? 'mystery_t2' : 'mystery_t1';
  return {
    kind: 'box',
    itemId,
    fromSiteId: fromSiteId || catDef?.siteId || 'residential',
  };
}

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

export function ensureCourtyardCats(state, { buyerHere = false, overflowCompact = false, forceRefresh = false } = {}, rng = Math.random) {
  const cs = ensureCatState(state);
  const stamp = `${state.day || 1}_${state.phase || 'morning'}`;
  if (!isCatSystemUnlocked(state)) {
    cs.courtyard = { stamp, visitors: [] };
    return [];
  }
  if (!forceRefresh && cs.courtyard.stamp === stamp) {
    // Also filter out any stale visitor from old saves that somehow wasn't familiar yet (unless carrying a preserved gift)
    return cs.courtyard.visitors.filter((v) => {
      if (v.gift) return true;
      const rec = cs.met[v.catId];
      return !!(rec && (rec.affinity || 0) >= CAT_COURTYARD_MIN_AFFINITY);
    });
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

  // 1. Priority: Deliver 1 queued gratitude gift from a familiar cat!
  const eligibleIdx = cs.pendingGifts.findIndex((pg) => {
    if (!pg || !CAT_BY_ID[pg.catId]) return false;
    if (pg.earnedPhase === 'preserved') return true;
    if ((pg.earnedDay || 0) < (state.day || 1)) return true;
    if (pg.earnedDay === state.day && pg.earnedPhase === 'outing' && state.phase === 'evening') return true;
    return false;
  });

  if (eligibleIdx >= 0) {
    const [pg] = cs.pendingGifts.splice(eligibleIdx, 1);
    const gift = pg.preRolledGift || buildGratitudeGiftForCat(state, pg.catId, pg.fromSiteId, rng);
    const prefIds = ['home_gate_front', 'home_yard_center', 'home_yard_left', 'home_wall_left', 'home_pillar_right'];
    const perch = prefIds.map((id) => poolPerches.find((p) => p.id === id)).find(Boolean) || poolPerches[0];
    if (perch) {
      usedCatIds.add(pg.catId);
      usedPerchIds.add(perch.id);
      visitors.push({
        catId: pg.catId,
        perchId: perch.id,
        initPose: 'sit',
        flip: false,
        jitter: 0,
        gift,
      });
    }
  }

  // 2. Casual visiting cat: STRICTLY from familiar cats (met AND affinity >= 3),
  // occasional cozy cadence (~24% empty / ~10% alongside gift, max 1 casual phase per day)!
  const curDay = state.day || 1;
  const familiarCats = getFamiliarCourtyardCats(state).filter((c) => !usedCatIds.has(c.id));
  const casualEligibleToday = (cs.lastCasualCourtyardDay || 0) !== curDay;
  const wantCasual =
    casualEligibleToday && familiarCats.length > 0
      ? visitors.length === 0
        ? rng() < 0.24
          ? 1
          : 0
        : rng() < 0.10
          ? 1
          : 0
      : 0;

  if (wantCasual > 0 && familiarCats.length > 0) {
    const chosenHomePts = visitors
      .map((v) => HOME_PERCHES.find((hp) => hp.id === v.perchId))
      .filter(Boolean)
      .map((hp) => mapHomeBgPoint(hp.u, hp.v, 0));
    let availPerches = poolPerches.filter((p) => {
      if (usedPerchIds.has(p.id)) return false;
      const pt = mapHomeBgPoint(p.u, p.v, 0);
      return chosenHomePts.every((o) => Math.hypot(o.x - pt.x, o.y - pt.y) >= 76);
    });
    if (!availPerches.length) availPerches = poolPerches.filter((p) => !usedPerchIds.has(p.id));
    if (availPerches.length > 0) {
      // Higher affinity cats drop by to sunbathe more often!
      const weights = familiarCats.map((c) => {
        const aff = cs.met[c.id]?.affinity || 3;
        return 1 + (aff - 2) * 0.25;
      });
      const sumW = weights.reduce((a, b) => a + b, 0);
      let roll = rng() * sumW;
      let picked = familiarCats[0];
      for (let i = 0; i < familiarCats.length; i++) {
        roll -= weights[i];
        if (roll <= 0) {
          picked = familiarCats[i];
          break;
        }
      }
      const p = pickRandom(availPerches, rng);
      usedCatIds.add(picked.id);
      usedPerchIds.add(p.id);
      cs.lastCasualCourtyardDay = curDay;
      visitors.push({
        catId: picked.id,
        perchId: p.id,
        initPose: pickInitialPoseForPerch(p, rng),
        flip: rng() < 0.45,
        jitter: Number(((rng() * 2 - 1) * 0.75).toFixed(2)),
        gift: null,
      });
    }
  }

  cs.courtyard = { stamp, visitors };
  return visitors;
}

// ============================================================================
// Interactions:
// - Petting (摸摸头): FREE, 0 affinity (Option B), counts as "meeting" on 1st interaction, logs once/day!
// - Feeding (喂小鱼干): FIXED ¥1, +1 affinity (cap 10), max 1/day/cat, unlocks courtyard & gratitude at >=3!
// - Claim Gift: Records real gift + icon + date into that cat's 《深宫曲》-style 相伴记事!
// ============================================================================
function getPlaceLabel(siteId) {
  if (siteId === 'home') return '自家小院';
  return LOCATIONS.find((l) => l.id === siteId)?.name || '街区';
}

function touchMetRecord(state, catId, siteId = null, via = 'pet') {
  const cs = ensureCatState(state);
  const catDef = CAT_BY_ID[catId];
  let rec = cs.met[catId];
  let isNewMet = false;
  if (!rec) {
    isNewMet = true;
    const metSite = siteId && siteId !== 'home' ? siteId : catDef?.siteId || 'residential';
    rec = {
      metDay: state.day || 1,
      metSiteId: metSite,
      affinity: 0,
      feeds: 0,
      pets: 0,
      lastFedDay: 0,
      lastPetLogDay: 0,
      giftsGiven: 0,
      warmGiftIds: [],
      logs: [],
    };
    const placeName = getPlaceLabel(siteId || metSite);
    pushCatLog(rec, {
      day: state.day || 1,
      kind: 'meet',
      text:
        via === 'feed'
          ? `在${placeName}第一次遇见了${catDef.name}，分享了第一条小鱼干。`
          : `在${placeName}第一次遇见了${catDef.name}，轻轻摸了摸它的头。`,
    });
    cs.met[catId] = rec;
  }
  return { rec, isNewMet };
}

export function isCatMet(state, catId) {
  const cs = ensureCatState(state);
  return !!cs.met[catId];
}

export function getCatAffinity(state, catId) {
  const cs = ensureCatState(state);
  return cs.met[catId]?.affinity || 0;
}

export function petCatInState(state, catId, siteId = null, rng = Math.random) {
  const catDef = CAT_BY_ID[catId];
  if (!catDef) return { ok: false };
  const curDay = state.day || 1;
  const { rec, isNewMet } = touchMetRecord(state, catId, siteId, 'pet');
  rec.pets = (rec.pets || 0) + 1;

  // Log petting at most once per day (skip if just logged 'meet' via pet on this exact click!)
  if (!isNewMet && rec.lastPetLogDay !== curDay) {
    rec.lastPetLogDay = curDay;
    const placeName = getPlaceLabel(siteId || catDef.siteId);
    const aff = rec.affinity || 0;
    const logText =
      aff >= 6
        ? `在${placeName}摸了摸${catDef.name}的头，它舒服得直往你掌心蹭。`
        : aff >= 3
          ? `在${placeName}摸了摸${catDef.name}的头，它眯起眼睛发出轻柔的呼噜声。`
          : `在${placeName}轻轻摸了摸${catDef.name}，它友好地晃了晃尾巴。`;
    pushCatLog(rec, { day: curDay, kind: 'pet', text: logText });
  } else if (isNewMet) {
    rec.lastPetLogDay = curDay;
  }

  const isFamiliar = (rec.affinity || 0) >= CAT_COURTYARD_MIN_AFFINITY;
  const pool = isFamiliar ? catDef.petLines : catDef.shyPetLines || catDef.petLines;
  const line = pickRandom(pool, rng) || `${catDef.name}开心地发出呼噜声~`;
  return {
    ok: true,
    isNewMet,
    affinity: rec.affinity || 0,
    isFamiliar,
    line,
    cat: catDef,
  };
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
    return { ok: false, reason: 'already_fed_today', line: `今天已经投喂过${catDef.name}啦，明天再来吧~` };
  }
  const curMoney = Math.round(((state.money || 0) + 1e-9) * 10) / 10;
  if (curMoney < CAT_FEED_COST) {
    return { ok: false, reason: 'not_enough_money', line: '金币不够买小鱼干啦，卖点废品再来吧~' };
  }

  state.money = Math.max(0, Math.round(((curMoney - CAT_FEED_COST) + 1e-9) * 10) / 10);
  const { rec, isNewMet } = touchMetRecord(state, catId, fromSiteId, 'feed');
  const prevAff = rec.affinity || 0;
  const nextAff = Math.min(CAT_MAX_AFFINITY, prevAff + 1);
  const gainedAffinity = nextAff > prevAff;
  rec.affinity = nextAff;
  rec.feeds = (rec.feeds || 0) + 1;
  rec.lastFedDay = curDay;
  cs.totalFeedsEver = (cs.totalFeedsEver || 0) + 1;

  const placeName = getPlaceLabel(fromSiteId || catDef.siteId);
  const justBecameFamiliar = prevAff < CAT_COURTYARD_MIN_AFFINITY && nextAff >= CAT_COURTYARD_MIN_AFFINITY;
  const justHitMax = prevAff < CAT_MAX_AFFINITY && nextAff >= CAT_MAX_AFFINITY;

  // Write heartfelt chronicle log!
  if (!isNewMet) {
    if (justBecameFamiliar) {
      pushCatLog(rec, {
        day: curDay,
        kind: 'familiar',
        text: `在${placeName}喂了小鱼干，${catDef.name}跟你熟络起来，记住了你家小院的方向。`,
      });
    } else if (justHitMax) {
      pushCatLog(rec, {
        day: curDay,
        kind: 'feed',
        text: `在${placeName}喂了小鱼干，${catDef.name}早已把你当成最信赖的朋友，满眼都是欢喜。`,
      });
    } else {
      pushCatLog(rec, {
        day: curDay,
        kind: 'feed',
        text: `在${placeName}给${catDef.name}喂了小鱼干，它开心地摇着尾巴蹭了蹭你。`,
      });
    }
  }

  // Gratitude gift roll: ONLY when this cat is familiar (affinity >= 3)!
  // 100% guaranteed on the exact feed that reaches 3/10 (first courtyard gift visit!),
  // then scales gently with affinity (42% at 3..5, 52% at 6..9, 65% at 10) + 3-feed pity!
  let hitGratitude = false;
  if (nextAff >= CAT_COURTYARD_MIN_AFFINITY) {
    const alreadyQueuedForCat = cs.pendingGifts.some((pg) => pg.catId === catId);
    const giftChance = nextAff >= 10 ? 0.65 : nextAff >= 6 ? 0.52 : 0.42;
    hitGratitude =
      !alreadyQueuedForCat &&
      cs.pendingGifts.length < 2 &&
      (justBecameFamiliar || cs.feedDryStreak >= 2 || rng() < giftChance);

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
  }

  const line = justBecameFamiliar
    ? `${catDef.name}跟你熟络起来啦，悄悄记住了你家小院的方向~`
    : pickRandom(catDef.feedLines, rng) || `${catDef.name}开心地吃掉小鱼干，朝你轻喵了一声~`;

  return {
    ok: true,
    isNewMet,
    affinity: nextAff,
    gainedAffinity,
    justBecameFamiliar,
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

  const { rec } = touchMetRecord(state, catId, 'home', 'feed');
  rec.giftsGiven = (rec.giftsGiven || 0) + 1;
  cs.totalGiftsReceived = (cs.totalGiftsReceived || 0) + 1;
  const curDay = state.day || 1;
  const tod = state.phase === 'evening' ? '傍晚' : '清晨';

  if (gift.kind === 'keepsake') {
    const warmGift = WARM_GIFT_BY_ID[gift.warmGiftId] || WARM_GIFT_BY_ID[gift.keepsakeId] || CAT_WARM_GIFTS[0];
    if (!Array.isArray(rec.warmGiftIds)) rec.warmGiftIds = [];
    if (warmGift && !rec.warmGiftIds.includes(warmGift.id)) {
      rec.warmGiftIds.push(warmGift.id);
    }
    const story = (warmGift?.story || '{cat}给你叼来了一份暖心小物。').replace('{cat}', catDef.name);
    pushCatLog(rec, {
      day: curDay,
      tod,
      kind: 'gift_warm',
      text: story,
      icon: warmGift?.icon || '',
    });
    return {
      ok: true,
      kind: 'keepsake',
      cat: catDef,
      keepsake: warmGift,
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
  pushCatLog(rec, {
    day: curDay,
    tod,
    kind: 'gift_item',
    text: `${catDef.name}特意跑来小院，给你叼来了一份「${itemDef?.name || '神秘小礼'}」，歪着头等你收下。`,
    icon: itemDef?.sprite3d || '',
  });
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
  for (const cat of CAT_ROSTER) {
    if (cs.met[cat.id]) metCount += 1;
  }
  return {
    totalCats: CAT_ROSTER.length,
    metCount,
  };
}

export function getAllCatAssetUrls() {
  const urls = [];
  for (const cat of CAT_ROSTER) {
    urls.push(cat.sprites.sit, cat.sprites.idle2, cat.sprites.walk, cat.sprites.belly);
  }
  for (const g of CAT_WARM_GIFTS) {
    urls.push(g.icon);
  }
  return urls;
}
