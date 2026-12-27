// 像素形象系统(文档 3.2):32×32 分层像素小人
// 图层顺序:base(身体) -> hair(发型) -> face(表情) -> top(上衣) -> bottom(下装) -> accessory(配饰)

import type { AvatarConfig } from '../api/types';
import {
  createGrid,
  fillRect,
  gridToRows,
  overlayLayer,
  putPixel,
  renderPixelArt,
  type Grid,
  type PixelArt,
  type TokenPalette,
} from './engine';

export const AVATAR_SIZE = 32;

// ---------------------------------------------------------------------------
// 部件选项与中文标签(AvatarDesigner 复用)
// ---------------------------------------------------------------------------
export const AVATAR_OPTIONS: {
  key: keyof AvatarConfig;
  label: string;
  choices: { value: string; label: string }[];
}[] = [
  { key: 'skin', label: '肤色', choices: [
    { value: 'light', label: '浅' },
    { value: 'medium', label: '中' },
    { value: 'dark', label: '深' },
  ] },
  { key: 'hair', label: '发型', choices: [
    { value: 'short', label: '短发' },
    { value: 'long', label: '长发' },
    { value: 'curly', label: '卷发' },
    { value: 'bun', label: '丸子头' },
  ] },
  { key: 'hairColor', label: '发色', choices: [
    { value: 'black', label: '黑' },
    { value: 'brown', label: '棕' },
    { value: 'blonde', label: '金' },
    { value: 'pink', label: '粉' },
    { value: 'blue', label: '蓝' },
  ] },
  { key: 'top', label: '上衣', choices: [
    { value: 'tshirt', label: 'T 恤' },
    { value: 'hoodie', label: '卫衣' },
    { value: 'shirt', label: '衬衫' },
  ] },
  { key: 'bottom', label: '下装', choices: [
    { value: 'pants', label: '裤子' },
    { value: 'skirt', label: '裙子' },
  ] },
  { key: 'accessory', label: '配饰', choices: [
    { value: 'none', label: '无' },
    { value: 'glasses', label: '眼镜' },
    { value: 'headphones', label: '耳机' },
    { value: 'hat', label: '帽子' },
  ] },
  { key: 'expression', label: '表情', choices: [
    { value: 'normal', label: '普通' },
    { value: 'happy', label: '开心' },
    { value: 'focused', label: '专注' },
  ] },
];

// ---------------------------------------------------------------------------
// 调色板
// ---------------------------------------------------------------------------
const SKIN_COLORS: Record<AvatarConfig['skin'], { main: string; shadow: string }> = {
  light: { main: '#f8d5a8', shadow: '#e6b98a' },
  medium: { main: '#d99a6c', shadow: '#bd7f54' },
  dark: { main: '#9a6a4a', shadow: '#7f5336' },
};

export const HAIR_COLOR_HEX: Record<AvatarConfig['hairColor'], string> = {
  black: '#3a3442',
  brown: '#7c4a24',
  blonde: '#edc04f',
  pink: '#f28fb8',
  blue: '#5b8fd9',
};

const HAIR_SHADOW_HEX: Record<AvatarConfig['hairColor'], string> = {
  black: '#26222e',
  brown: '#5c3518',
  blonde: '#c99b30',
  pink: '#cf6f9b',
  blue: '#3f6db3',
};

const TOP_COLORS: Record<AvatarConfig['top'], { main: string; dark: string; light: string }> = {
  tshirt: { main: '#4aa3d8', dark: '#2f7eae', light: '#f7f1dc' },
  hoodie: { main: '#e05a5a', dark: '#b03e3e', light: '#f6e7c9' },
  shirt: { main: '#f0ead8', dark: '#cfc6ad', light: '#ffffff' },
};

const BOTTOM_COLORS: Record<AvatarConfig['bottom'], { main: string; dark: string }> = {
  pants: { main: '#3f5d85', dark: '#2e4666' },
  skirt: { main: '#d65f8f', dark: '#ad4671' },
};

const ACCESSORY_COLORS: Record<AvatarConfig['accessory'], { main: string; dark: string }> = {
  none: { main: '', dark: '' },
  glasses: { main: '#2b2738', dark: '#4b4660' },
  headphones: { main: '#ef5f5f', dark: '#b83f3f' },
  hat: { main: '#f0b93b', dark: '#bf8d20' },
};

// ---------------------------------------------------------------------------
// 各部件图层
// ---------------------------------------------------------------------------

/** 基础身体:头、耳、脖子、手臂、双腿(衣服覆盖其上) */
function buildBase(): Grid {
  const g = createGrid(AVATAR_SIZE, AVATAR_SIZE);
  // 头部轮廓
  fillRect(g, 11, 5, 10, 1, 's'); // 头顶
  fillRect(g, 10, 6, 12, 4, 's'); // 额头 y6..9
  fillRect(g, 9, 10, 14, 2, 's'); // 耳朵 y10..11
  fillRect(g, 10, 12, 12, 3, 's'); // 脸颊 y12..14
  fillRect(g, 11, 15, 10, 1, 's'); // 下巴 y15
  fillRect(g, 12, 16, 8, 1, 's'); // y16
  // 脖子 y17..18
  fillRect(g, 14, 17, 4, 2, 's');
  // 手臂 x7..9 / x22..24, y19..26(袖子覆盖上半段,露出手部)
  fillRect(g, 7, 19, 3, 8, 's');
  fillRect(g, 22, 19, 3, 8, 's');
  // 双腿 x12..14 / x17..19, y25..28(裤子覆盖,裙子露出小腿)
  fillRect(g, 12, 25, 3, 4, 's');
  fillRect(g, 17, 25, 3, 4, 's');
  return g;
}

/** 发型:h=发色主色 H=发色暗色 */
function buildHair(hair: AvatarConfig['hair']): Grid {
  const g = createGrid(AVATAR_SIZE, AVATAR_SIZE);
  if (hair === 'short') {
    fillRect(g, 12, 3, 8, 1, 'h');
    fillRect(g, 10, 4, 12, 3, 'h'); // 刘海 y4..6
    fillRect(g, 10, 7, 1, 4, 'h'); // 左鬓角 y7..10
    fillRect(g, 21, 7, 1, 4, 'h'); // 右鬓角
  } else if (hair === 'long') {
    fillRect(g, 12, 3, 8, 1, 'h');
    fillRect(g, 10, 4, 12, 3, 'h'); // 刘海 y4..6
    fillRect(g, 9, 7, 2, 10, 'h'); // 左侧长发 x9..10 y7..16
    fillRect(g, 21, 7, 2, 10, 'h'); // 右侧长发 x21..22 y7..16
    putPixel(g, 10, 17, 'h');
    putPixel(g, 21, 17, 'h');
  } else if (hair === 'curly') {
    fillRect(g, 12, 2, 3, 1, 'h'); // 顶部卷毛突起
    fillRect(g, 17, 2, 3, 1, 'h');
    fillRect(g, 10, 3, 12, 1, 'h');
    fillRect(g, 8, 4, 16, 2, 'h'); // 蓬松头顶 y4..5
    fillRect(g, 9, 6, 3, 1, 'h'); // 锯齿刘海
    fillRect(g, 14, 6, 4, 1, 'h');
    fillRect(g, 20, 6, 3, 1, 'h');
    fillRect(g, 8, 7, 2, 5, 'h'); // 两侧卷发 x8..9 y7..11
    fillRect(g, 22, 7, 2, 5, 'h');
    putPixel(g, 9, 12, 'h');
    putPixel(g, 22, 12, 'h');
  } else {
    // bun 丸子头
    fillRect(g, 14, 1, 4, 1, 'h'); // 丸子顶 y1
    fillRect(g, 13, 2, 6, 1, 'h'); // y2
    fillRect(g, 14, 3, 4, 1, 'H'); // 发绳 y3
    fillRect(g, 10, 4, 12, 3, 'h'); // 刘海 y4..6
    fillRect(g, 10, 7, 1, 4, 'h');
    fillRect(g, 21, 7, 1, 4, 'h');
  }
  return g;
}

/** 表情:眼睛 y11..12(x12..13 / x18..19),嘴 y14..15,腮红 y13 */
function buildFace(expression: AvatarConfig['expression']): Grid {
  const g = createGrid(AVATAR_SIZE, AVATAR_SIZE);

  if (expression === 'happy') {
    // ^ ^ 弯眼
    putPixel(g, 13, 11, 'e');
    putPixel(g, 12, 12, 'e');
    putPixel(g, 14, 12, 'e');
    putPixel(g, 18, 11, 'e');
    putPixel(g, 17, 12, 'e');
    putPixel(g, 19, 12, 'e');
    // U 型笑嘴
    putPixel(g, 14, 14, 'm');
    putPixel(g, 17, 14, 'm');
    putPixel(g, 15, 15, 'm');
    putPixel(g, 16, 15, 'm');
  } else {
    // 普通 2x2 眼睛(左上高光)
    putPixel(g, 12, 11, 'w');
    putPixel(g, 13, 11, 'e');
    putPixel(g, 12, 12, 'e');
    putPixel(g, 13, 12, 'e');
    putPixel(g, 18, 11, 'w');
    putPixel(g, 19, 11, 'e');
    putPixel(g, 18, 12, 'e');
    putPixel(g, 19, 12, 'e');

    if (expression === 'focused') {
      // 专注:眉毛压低
      putPixel(g, 12, 10, 'e');
      putPixel(g, 13, 10, 'e');
      putPixel(g, 18, 10, 'e');
      putPixel(g, 19, 10, 'e');
    }
    // 2px 平嘴
    putPixel(g, 15, 14, 'm');
    putPixel(g, 16, 14, 'm');
  }

  // 腮红(普通 / 开心)
  if (expression !== 'focused') {
    putPixel(g, 10, 13, 'p');
    putPixel(g, 11, 13, 'p');
    putPixel(g, 20, 13, 'p');
    putPixel(g, 21, 13, 'p');
  }
  return g;
}

/** 上衣:躯干 x10..21 y18..24;袖子 x7..9 / x22..24 */
function buildTop(top: AvatarConfig['top']): Grid {
  const g = createGrid(AVATAR_SIZE, AVATAR_SIZE);

  if (top === 'tshirt') {
    // 短袖 y19..22(下臂露肤色)
    fillRect(g, 7, 19, 2, 4, 't');
    fillRect(g, 9, 19, 1, 4, 'T');
    fillRect(g, 22, 19, 1, 4, 'T');
    fillRect(g, 23, 19, 2, 4, 't');
    // 肩线(中间 x14..17 空缺露出脖子)
    fillRect(g, 10, 18, 4, 1, 't');
    fillRect(g, 18, 18, 4, 1, 't');
    // 躯干
    fillRect(g, 10, 19, 12, 6, 't');
    // 胸口小图案
    fillRect(g, 15, 21, 2, 2, 'l');
  } else if (top === 'hoodie') {
    // 帽兜护颈 y17
    fillRect(g, 11, 17, 3, 1, 't');
    fillRect(g, 18, 17, 3, 1, 't');
    // 肩线
    fillRect(g, 10, 18, 4, 1, 't');
    fillRect(g, 18, 18, 4, 1, 't');
    // 躯干
    fillRect(g, 10, 19, 12, 6, 't');
    // 长袖 y19..24
    fillRect(g, 7, 19, 2, 6, 't');
    fillRect(g, 9, 19, 1, 6, 'T');
    fillRect(g, 22, 19, 1, 6, 'T');
    fillRect(g, 23, 19, 2, 6, 't');
    // 抽绳
    putPixel(g, 13, 19, 'l');
    putPixel(g, 13, 20, 'l');
    putPixel(g, 18, 19, 'l');
    putPixel(g, 18, 20, 'l');
    // 袋鼠兜
    putPixel(g, 12, 22, 'T');
    putPixel(g, 19, 22, 'T');
    fillRect(g, 13, 23, 6, 1, 'T');
  } else {
    // shirt 衬衫
    // 肩 + 领尖(中间露脖子)
    fillRect(g, 10, 18, 3, 1, 't');
    fillRect(g, 13, 18, 2, 1, 'l');
    fillRect(g, 17, 18, 2, 1, 'l');
    fillRect(g, 19, 18, 3, 1, 't');
    // 躯干
    fillRect(g, 10, 19, 12, 6, 't');
    // 长袖
    fillRect(g, 7, 19, 2, 6, 't');
    fillRect(g, 9, 19, 1, 6, 'T');
    fillRect(g, 22, 19, 1, 6, 'T');
    fillRect(g, 23, 19,2, 6, 't');
    // 门襟 + 纽扣
    fillRect(g, 16, 19, 1, 6, 'T');
    putPixel(g, 16, 20, 'l');
    putPixel(g, 16, 22, 'l');
    // 胸袋
    fillRect(g, 11, 20, 2, 2, 'T');
  }
  return g;
}

/** 下装:腰 y25..28 + 鞋子 y29..30 */
function buildBottom(bottom: AvatarConfig['bottom']): Grid {
  const g = createGrid(AVATAR_SIZE, AVATAR_SIZE);

  if (bottom === 'pants') {
    fillRect(g, 10, 25, 12, 2, 'b'); // 腰 y25..26
    fillRect(g, 10, 27, 5, 2, 'b'); // 左裤腿 y27..28
    fillRect(g, 17, 27, 5, 2, 'b'); // 右裤腿
    fillRect(g, 10, 28, 5, 1, 'B'); // 裤脚暗边
    fillRect(g, 17, 28, 5, 1, 'B');
    fillRect(g, 10, 25, 1, 2, 'B'); // 侧缝
    fillRect(g, 21, 25, 1, 2, 'B');
  } else {
    fillRect(g, 10, 25, 12, 2, 'b'); // 腰 y25..26
    fillRect(g, 9, 27, 14, 1, 'B'); // A 字裙摆 y27(下方 y28 露小腿)
  }

  // 鞋子
  fillRect(g, 10, 29, 5, 1, 'o');
  fillRect(g, 17, 29, 5, 1, 'o');
  fillRect(g, 10, 30, 5, 1, 'k'); // 鞋底
  fillRect(g, 17, 30, 5, 1, 'k');
  return g;
}

/** 配饰:眼镜 / 耳机 / 帽子 */
function buildAccessory(accessory: AvatarConfig['accessory']): Grid {
  const g = createGrid(AVATAR_SIZE, AVATAR_SIZE);

  if (accessory === 'glasses') {
    // 左右镜框包围眼睛
    putPixel(g, 11, 11, 'a');
    putPixel(g, 14, 11, 'a');
    putPixel(g, 11, 12, 'a');
    putPixel(g, 14, 12, 'a');
    putPixel(g, 17, 11, 'a');
    putPixel(g, 20, 11, 'a');
    putPixel(g, 17, 12, 'a');
    putPixel(g, 20, 12, 'a');
    // 鼻梁
    putPixel(g, 15, 11, 'a');
    putPixel(g, 16, 11, 'a');
    // 镜腿
    putPixel(g, 10, 11, 'a');
    putPixel(g, 21, 11, 'a');
  } else if (accessory === 'headphones') {
    // 顶部弧形头带
    fillRect(g, 13, 1, 6, 1, 'a');
    putPixel(g, 12, 2, 'a');
    putPixel(g, 19, 2, 'a');
    putPixel(g, 11, 3, 'a');
    putPixel(g, 20, 3, 'a');
    // 两侧竖带
    fillRect(g, 10, 4, 1, 6, 'a');
    fillRect(g, 21, 4, 1, 6, 'a');
    // 耳罩
    fillRect(g, 8, 10, 2, 3, 'a');
    fillRect(g, 22, 10, 2, 3, 'a');
    putPixel(g, 8, 11, 'A');
    putPixel(g, 23, 11, 'A');
  } else if (accessory === 'hat') {
    // 帽冠
    fillRect(g, 13, 2, 6, 1, 'a');
    fillRect(g, 11, 3, 10, 1, 'a');
    fillRect(g, 10, 4, 12, 2, 'a'); // y4..5
    // 帽檐(超出头部两侧)
    fillRect(g, 8, 6, 16, 1, 'A');
    // 帽徽
    putPixel(g, 15, 3, 'l');
    putPixel(g, 16, 3, 'l');
  }
  return g;
}

// ---------------------------------------------------------------------------
// 组合输出
// ---------------------------------------------------------------------------
export function buildAvatarGrid(config: AvatarConfig): Grid {
  const g = createGrid(AVATAR_SIZE, AVATAR_SIZE);
  overlayLayer(g, buildBase());
  overlayLayer(g, buildHair(config.hair));
  overlayLayer(g, buildFace(config.expression));
  overlayLayer(g, buildTop(config.top));
  overlayLayer(g, buildBottom(config.bottom));
  overlayLayer(g, buildAccessory(config.accessory));
  return g;
}

export function avatarPalette(config: AvatarConfig): TokenPalette {
  const skin = SKIN_COLORS[config.skin];
  const hairMain = HAIR_COLOR_HEX[config.hairColor];
  const hairDark = HAIR_SHADOW_HEX[config.hairColor];
  const top = TOP_COLORS[config.top];
  const bottom = BOTTOM_COLORS[config.bottom];
  const acc = ACCESSORY_COLORS[config.accessory];
  return {
    s: skin.main,
    S: skin.shadow,
    h: hairMain,
    H: hairDark,
    e: '#2c2733', // 眼睛
    w: '#ffffff', // 高光
    m: '#c2554d', // 嘴
    p: '#f3a8a0', // 腮红
    t: top.main,
    T: top.dark,
    l: top.light,
    b: bottom.main,
    B: bottom.dark,
    o: '#3c3244', // 鞋面
    k: '#272130', // 鞋底
    a: acc.main,
    A: acc.dark,
  };
}

/** 生成形象像素画(SVG path),组件层直接渲染 */
export function buildAvatarArt(config: AvatarConfig): PixelArt {
  return renderPixelArt(gridToRows(buildAvatarGrid(config)), avatarPalette(config));
}

/** 随机形象(设计器"随机"按钮) */
export function randomAvatarConfig(): AvatarConfig {
  const pick = <T,>(list: readonly T[]): T => list[Math.floor(Math.random() * list.length)];
  return {
    skin: pick(['light', 'medium', 'dark'] as const),
    hair: pick(['short', 'long', 'curly', 'bun'] as const),
    hairColor: pick(['black', 'brown', 'blonde', 'pink', 'blue'] as const),
    top: pick(['tshirt', 'hoodie', 'shirt'] as const),
    bottom: pick(['pants', 'skirt'] as const),
    accessory: pick(['none', 'glasses', 'headphones', 'hat'] as const),
    expression: pick(['normal', 'happy', 'focused'] as const),
  };
}
