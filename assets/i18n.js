'use strict';
window.PhotoArtifyI18n = (() => {
  const zh = {
    'Photo details':'相片資訊', 'File size':'檔案大小', 'Camera':'相機', 'Date taken':'拍攝日期',
    'Lens':'鏡頭', 'Shutter speed':'快門速度', 'Aperture':'光圈', 'ISO':'ISO', 'Focal length':'焦距',
    'Reading photo details…':'正在讀取相片資訊…',
    'No camera EXIF details found in this photo.':'這張相片沒有相機 EXIF 資訊。',
    'Camera EXIF details are unavailable for this photo.':'無法讀取這張相片的相機 EXIF 資訊。',
    'Share this app':'分享此應用程式', 'Link Copied':'已複製連結',
    'Please copy the link below.':'請複製下方連結。', 'Link to PhotoArtify':'PhotoArtify 連結',
    'Reset':'重設', 'Import Photo':'匯入相片', 'A little creativity starts with a photo.':'從一張相片，開始一點創意。',
    'Choose a photo':'選擇相片', 'or drop it here · JPG, PNG, WebP and more':'或拖放至此 · JPG、PNG、WebP 等格式',
    'Change photo':'更換相片', 'Your photos stay on your device.':'相片只會留在你的裝置。', 'Settings':'設定',
    'Find a style that feels like you.':'找到屬於你的風格。', 'Photo look':'相片風格', 'Effect strength':'效果強度',
    'Save size':'儲存尺寸', 'Standard · up to 1200 px':'標準 · 最長邊 1200 px', 'Large · up to 2400 px':'大圖 · 最長邊 2400 px', 'Original size':'原始尺寸',
    'File format':'檔案格式', 'Preview updates automatically. Painting and craft styles are creative photo effects.':'預覽會自動更新。繪畫及手工風格為創意相片濾鏡效果。',
    'Save options':'儲存選項', 'Choose the image size and format.':'選擇圖片尺寸及格式。', 'Save':'儲存', 'Cancel':'取消',
    'Result':'效果預覽', 'Your next little masterpiece.':'你的小小傑作。', 'Your artwork will appear here':'作品將會顯示在這裡',
    'Import a photo to get started.':'匯入相片即可開始。', 'Original':'原圖', 'Artified':'藝術效果',
    'Compare original and artwork':'比較原圖與作品', 'Save to Photos':'儲存相片', 'Download image':'下載圖片',
    'Turn your photos into art.':'將相片變成藝術。', 'About PhotoArtify':'關於 PhotoArtify',
    'Choose a photo, pick an art style, and save something a little different.':'選擇相片和藝術風格，儲存別具一格的作品。',
    'Everything is processed in your browser. Photos are not uploaded or stored after you close this page.':'所有處理均在瀏覽器完成。相片不會上傳，關閉頁面後亦不會保留。',
    'Save to Photos opens your device’s share sheet when supported. You can always download your image instead.':'如裝置支援，「儲存相片」會開啟分享選單。你亦可直接下載圖片。',
    'Oil painting':'油畫', 'Watercolour painting':'水彩畫', 'Pencil sketch':'鉛筆素描',
    'Graphite portrait':'石墨人像素描', 'Fine-line pencil':'細線鉛筆稿', 'Colored pencil':'彩色鉛筆',
    'Hand-drawn':'手繪插畫', 'Paper craft and collage':'紙藝與拼貼',
    'Embroidery and cross-stitch':'刺繡及十字繡', 'Mosaic':'馬賽克',
    'Kodak Gold 200':'Kodak Gold 200', 'Kodak Portra 400':'Kodak Portra 400',
    'Kodak Ektar 100':'Kodak Ektar 100', 'Kodak Ektachrome E100':'Kodak Ektachrome E100',
    'Kodak Ultramax 400':'Kodak Ultramax 400', 'Kodak Tri-X 400':'Kodak Tri-X 400',
    'Charcoal drawing':'炭筆畫', 'Ink wash':'水墨畫', 'Linocut / woodcut':'刻印版畫', 'Stained glass':'彩繪玻璃',
    'Risograph print':'孔版印刷', 'Fujifilm Velvia':'Fujifilm Velvia', 'Chalk pastel':'粉彩畫', 'Pop art':'普普藝術',
    'Fujifilm Classic Chrome':'富士 Classic Chrome', 'Fujifilm Pro 400H':'Fujifilm Pro 400H',
    'Fujifilm Superia 400':'Fujifilm Superia 400', 'Fujifilm Astia 100F':'Fujifilm Astia 100F',
    'Fujifilm Provia 100F':'Fujifilm Provia 100F', 'CineStill 800T':'CineStill 800T',
    'CineStill 400D':'CineStill 400D', 'Agfa Vista 400':'Agfa Vista 400',
    'LomoChrome Metropolis':'LomoChrome Metropolis', 'Cross Process':'交叉沖洗', 'Vintage film':'復古底片',
    'Creating your preview…':'正在製作預覽…',
    'Could not process this photo. Try a smaller image or reload the page.':'無法處理相片。請嘗試較小的圖片或重新載入頁面。',
    'Please choose a photo smaller than 40 MB.':'請選擇小於 40 MB 的相片。', 'Please choose an image file.':'請選擇圖片檔案。',
    'Opening photo…':'正在開啟相片…', 'Could not open this photo. Try a JPG, PNG, or WebP under 60 megapixels.':'無法開啟相片。請嘗試低於六千萬像素的 JPG、PNG 或 WebP。',
    'Image shared.':'已分享圖片。', 'Sharing is unavailable. Use Download image instead.':'無法分享。請改用「下載圖片」。',
    'Preparing your image…':'正在準備圖片…', 'Image ready. Tap Save, then Save to Photos to open the share sheet.':'圖片已準備好。請點選「儲存」，再點選「儲存相片」以開啟分享選單。',
    'Download started.':'已開始下載。', 'Could not save. Try the Standard save size.':'無法儲存。請嘗試使用標準尺寸。',
    'App actions':'應用程式操作', 'Imported photo':'匯入的相片', 'Styled photo':'藝術效果相片', 'Original photo':'原圖', 'Close':'關閉'
  };
  let language = 'en';
  try { language = localStorage.getItem('photo-artify-language') === 'zh-Hant' ? 'zh-Hant' : 'en'; } catch (_) {}
  const t = (key) => language === 'zh-Hant' ? (zh[key] || key) : key;
  function apply() {
    document.documentElement.lang = language;
    document.querySelectorAll('[data-i18n]').forEach((el) => { el.textContent = t(el.dataset.i18n); });
    document.querySelectorAll('[data-message]').forEach((el) => { el.textContent = t(el.dataset.message); });
    document.querySelectorAll('[aria-label], img[alt]').forEach((el) => {
      const attribute = el.hasAttribute('aria-label') ? 'aria-label' : 'alt';
      if (!el.dataset.originalLabel) el.dataset.originalLabel = el.getAttribute(attribute);
      el.setAttribute(attribute, t(el.dataset.originalLabel));
    });
  }
  function toggle() { language = language === 'en' ? 'zh-Hant' : 'en'; try { localStorage.setItem('photo-artify-language', language); } catch (_) {} apply(); }
  return { t, apply, toggle };
})();
