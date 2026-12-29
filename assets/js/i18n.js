/* 简 / 繁 文案 */
(function () {
  const T = {
    'zh-Hans': {
      titleSub: '一句一句 · 跟着电影说',
      titleSkip: '选一部开始',
      tagline: '台词跟读',
      toolImport: '导入台词',
      toolList: '台词表',
      toolSettings: '设置',
      listen: '示范',
      rec: '跟读',
      repeat: '复读',
      mine: '回放我的',
      avg: '平均',
      done: '已练',
      close: '关闭',
      searchPh: '搜索台词…',
      cancel: '取消',
      done2: '好了',

      impTitle: '导入台词',
      impLead: '示例只含少量短句，仅用来演示功能。完整台词请自行导入：粘贴文本，或选择 .srt / .vtt / .txt 文件。数据只保存在你的浏览器里，不会上传。',
      impPaste: '粘贴',
      impPh: '每行一句，例如：\n\nDo you believe in love at first sight?\nI know.\n\n也可以双语，用 || 分隔：\nWe are in a fight. It\'s okay. || 我们在吵架，没关系。\n\n或者直接粘贴整份 SRT 字幕。',
      impFile: '或选择文件',
      impBilingual: '字幕是双语（下一行是中文）',
      impTarget: '放到哪一部',
      impAppend: '追加',
      impReplace: '覆盖',
      impNote: '<b>格式说明</b><br>· 每行一句；空行、序号行会被忽略<br>· 双语：<code>英文 || 中文</code>，或打开「双语」开关让字幕的下一行当中文<br>· SRT / VTT：自动识别时间码，之后可挂本地原声做区间复读<br>· 台词存进浏览器本地存储，刷新不丢；换浏览器或清数据会丢，重要的话记得留底',
      impReset: '恢复示例',
      impGo: '导入',

      setTitle: '设置',
      setVoice: '示范音',
      setVoicePick: '朗读声音',
      setRate: '语速',
      setAudio: '原声文件（可选，本地读取，不上传）',
      setAudioNote: '挂上电影音轨后，「示范」与「复读」会播放该句对应时间段的声音。文件只在本页有效，刷新后要重新选一次。台词需带时间码（SRT / VTT 导入）才能定位。',
      setRepeat: '复读',
      setRepTimes: '复读次数',
      setRepGap: '句间停顿',
      setFlow: '跟读流程',
      setCountdown: '开始前倒数',
      setDemoFirst: '跟读前先放示范',
      setAutoNext: '打完分自动下一句',
      setAccent: '识别口音',
      setData: '记录',
      setClear: '清空所有练习记录',
      setClearBtn: '清空',

      hIdle: '按 空格 开始跟读 · S 听示范 · R 复读',
      hIdleTouch: '点麦克风开始跟读',
      hDoneTouch: '点麦克风再来一次 · 点箭头换下一句',
      hListen: '听示范…',
      hRepeating: '复读中',
      hLeft: '还剩 {n} 次',
      hRec: '正在听你说 · 说完再按一次停止',
      hCount: '准备…',
      hScoring: '评分中…',
      hDone: '按空格再来一次 · → 下一句',
      hNoSR: '这个浏览器不支持语音识别，只能录音回放。建议用 Chrome 或 Edge。',
      hMicDenied: '拿不到麦克风权限，请在浏览器地址栏放行后重试',
      hNoMic: '这个浏览器不支持录音',
      hEmpty: '这一部还没有台词，点右上角「导入台词」',
      hNoAudio: '没挂原声文件，先用朗读示范',
      hMine: '正在回放你的录音',

      gPerfect: '完美',
      gGreat: '很棒',
      gGood: '不错',
      gAlmost: '差一点',
      gKeep: '再练练',
      dMatch: '对上 {m}/{n} 词',
      dExtra: '多读 {n}',
      dMiss: '漏 {n}',
      dWrong: '错 {n}',
      dHeard: '你说的是',
      dNone: '没听清你说了什么',

      tImported: '已导入 {n} 句',
      tNothing: '没解析出台词，检查一下格式',
      tReset: '已恢复示例台词',
      tCleared: '练习记录已清空',
      tAudio: '原声已挂上：{n}',
      tAudioShort: '原声已挂上，但没有带时间码的台词，无法定位',
      tNeedSR: '当前浏览器没有语音识别，录音仍可用',
      tEnd: '已经是最后一句',
      tFirst: '已经是第一句',
      tSample: '示例',
      tCopied: '已复制',
      listEmpty: '没有匹配的台词',
    },

    'zh-Hant': {
      titleSub: '一句一句 · 跟著電影說',
      titleSkip: '選一部開始',
      tagline: '台詞跟讀',
      toolImport: '匯入台詞',
      toolList: '台詞表',
      toolSettings: '設定',
      listen: '示範',
      rec: '跟讀',
      repeat: '複讀',
      mine: '回放我的',
      avg: '平均',
      done: '已練',
      close: '關閉',
      searchPh: '搜尋台詞…',
      cancel: '取消',
      done2: '好了',

      impTitle: '匯入台詞',
      impLead: '範例只含少量短句，僅用來示範功能。完整台詞請自行匯入：貼上文字，或選擇 .srt / .vtt / .txt 檔案。資料只儲存在你的瀏覽器裡，不會上傳。',
      impPaste: '貼上',
      impPh: '每行一句，例如：\n\nDo you believe in love at first sight?\nI know.\n\n也可以雙語，用 || 分隔：\nWe are in a fight. It\'s okay. || 我們在吵架，沒關係。\n\n或者直接貼上整份 SRT 字幕。',
      impFile: '或選擇檔案',
      impBilingual: '字幕是雙語（下一行是中文）',
      impTarget: '放到哪一部',
      impAppend: '附加',
      impReplace: '覆蓋',
      impNote: '<b>格式說明</b><br>· 每行一句；空行、序號行會被忽略<br>· 雙語：<code>英文 || 中文</code>，或開啟「雙語」開關讓字幕的下一行當中文<br>· SRT / VTT：自動辨識時間碼，之後可掛本機原聲做區間複讀<br>· 台詞存進瀏覽器本機儲存，重新整理不會遺失；換瀏覽器或清資料會遺失，重要的話記得留底',
      impReset: '還原範例',
      impGo: '匯入',

      setTitle: '設定',
      setVoice: '示範音',
      setVoicePick: '朗讀聲音',
      setRate: '語速',
      setAudio: '原聲檔案（選填，本機讀取，不上傳）',
      setAudioNote: '掛上電影音軌後，「示範」與「複讀」會播放該句對應時間段的聲音。檔案只在本頁有效，重新整理後要重新選一次。台詞需帶時間碼（SRT / VTT 匯入）才能定位。',
      setRepeat: '複讀',
      setRepTimes: '複讀次數',
      setRepGap: '句間停頓',
      setFlow: '跟讀流程',
      setCountdown: '開始前倒數',
      setDemoFirst: '跟讀前先播放示範',
      setAutoNext: '打完分自動下一句',
      setAccent: '辨識口音',
      setData: '紀錄',
      setClear: '清空所有練習紀錄',
      setClearBtn: '清空',

      hIdle: '按 空白鍵 開始跟讀 · S 聽示範 · R 複讀',
      hIdleTouch: '點麥克風開始跟讀',
      hDoneTouch: '點麥克風再來一次 · 點箭頭換下一句',
      hListen: '聽示範…',
      hRepeating: '複讀中',
      hLeft: '還剩 {n} 次',
      hRec: '正在聽你說 · 說完再按一次停止',
      hCount: '準備…',
      hScoring: '評分中…',
      hDone: '按空白鍵再來一次 · → 下一句',
      hNoSR: '這個瀏覽器不支援語音辨識，只能錄音回放。建議用 Chrome 或 Edge。',
      hMicDenied: '拿不到麥克風權限，請在瀏覽器網址列放行後重試',
      hNoMic: '這個瀏覽器不支援錄音',
      hEmpty: '這一部還沒有台詞，點右上角「匯入台詞」',
      hNoAudio: '沒掛原聲檔案，先用朗讀示範',
      hMine: '正在回放你的錄音',

      gPerfect: '完美',
      gGreat: '很棒',
      gGood: '不錯',
      gAlmost: '差一點',
      gKeep: '再練練',
      dMatch: '對上 {m}/{n} 詞',
      dExtra: '多讀 {n}',
      dMiss: '漏 {n}',
      dWrong: '錯 {n}',
      dHeard: '你說的是',
      dNone: '沒聽清你說了什麼',

      tImported: '已匯入 {n} 句',
      tNothing: '沒解析出台詞，檢查一下格式',
      tReset: '已還原範例台詞',
      tCleared: '練習紀錄已清空',
      tAudio: '原聲已掛上：{n}',
      tAudioShort: '原聲已掛上，但沒有帶時間碼的台詞，無法定位',
      tNeedSR: '目前瀏覽器沒有語音辨識，錄音仍可用',
      tEnd: '已經是最後一句',
      tFirst: '已經是第一句',
      tSample: '範例',
      tCopied: '已複製',
      listEmpty: '沒有符合的台詞',
    },
  };

  const L = { lang: 'zh-Hans' };

  L.t = function (key, vars) {
    const pack = T[L.lang] || T['zh-Hans'];
    let s = pack[key] != null ? pack[key] : (T['zh-Hans'][key] != null ? T['zh-Hans'][key] : key);
    if (vars) for (const k in vars) s = s.replace('{' + k + '}', vars[k]);
    return s;
  };

  L.apply = function (root) {
    root = root || document;
    root.querySelectorAll('[data-i18n]').forEach(function (el) {
      const v = L.t(el.getAttribute('data-i18n'));
      if (v.indexOf('<') >= 0) el.innerHTML = v; else el.textContent = v;
    });
    root.querySelectorAll('[data-i18n-ph]').forEach(function (el) {
      el.setAttribute('placeholder', L.t(el.getAttribute('data-i18n-ph')));
    });
    root.querySelectorAll('[data-i18n-title]').forEach(function (el) {
      el.setAttribute('title', L.t(el.getAttribute('data-i18n-title')));
    });
    document.documentElement.lang = L.lang === 'zh-Hant' ? 'zh-Hant' : 'zh-CN';
  };

  window.I18N = L;
})();
