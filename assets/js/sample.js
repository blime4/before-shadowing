/* 内置示例：每部几句简短的著名短句，仅用于演示跟读 / 复读 / 打分流程。
   完整台词受版权保护，不随工具分发 —— 请用「导入台词」放入你自己的台词。 */
(function () {
  const FILMS = {
    sunrise: {
      id: 'sunrise',
      name: 'Before Sunrise',
      year: '1995',
      place: 'Vienna',
      lines: [
        { en: 'Do you believe in love at first sight?', zh: '你相信一见钟情吗？', zhHant: '你相信一見鍾情嗎？' },
        { en: 'How do you ever get to know someone?', zh: '一个人到底要怎样才能了解另一个人？', zhHant: '一個人到底要怎樣才能了解另一個人？' },
        { en: 'I think it is when you are in the middle of it, and you do not even realize.', zh: '我想，是当你身在其中、却浑然不觉的时候。', zhHant: '我想，是當你身在其中、卻渾然不覺的時候。' },
        { en: 'May your coming in and going out be a pleasant one.', zh: '愿你来去皆欢愉。', zhHant: '願你來去皆歡愉。' },
      ],
    },
    sunset: {
      id: 'sunset',
      name: 'Before Sunset',
      year: '2004',
      place: 'Paris',
      lines: [
        { en: 'Baby, you are gonna miss that plane.', zh: '宝贝，你要误机了。', zhHant: '寶貝，你要誤機了。' },
        { en: 'I know.', zh: '我知道。', zhHant: '我知道。' },
        { en: 'You have the most beautiful eyes.', zh: '你的眼睛是我见过最美的。', zhHant: '你的眼睛是我見過最美的。' },
        { en: 'It is a beautiful day in Paris.', zh: '巴黎今天真美。', zhHant: '巴黎今天真美。' },
      ],
    },
    midnight: {
      id: 'midnight',
      name: 'Before Midnight',
      year: '2013',
      place: 'Messinia',
      lines: [
        { en: 'We are in a fight. It is okay.', zh: '我们在吵架，没关系。', zhHant: '我們在吵架，沒關係。' },
        { en: 'Still there. Still there.', zh: '还在。还在。', zhHant: '還在。還在。' },
        { en: 'It is not the end of the world.', zh: '这又不是世界末日。', zhHant: '這又不是世界末日。' },
        { en: 'I love you.', zh: '我爱你。', zhHant: '我愛你。' },
      ],
    },
  };

  window.FILMS = FILMS;
  window.FILM_ORDER = ['sunrise', 'sunset', 'midnight'];
})();
