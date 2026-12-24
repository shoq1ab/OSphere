/* Resolve the published or on-TV theme before either profile starts. */
(function(){
 'use strict';
 var cfg=window.OSPHERE_LAYOUT||{};
var storedTheme='';
try{storedTheme=window.localStorage.getItem('osphere-theme-override-v1')||'';}catch(storageError){}
var allowedThemes=['cinematic','minimal','entertainment','neon','glass','retro','family','easy-read','contrast','osphere-tv','osphere-tv-minimal','osphere-tv-glass','osphere-tv-neon','osphere-tv-family','osphere-minimal','osphere-minimal-ember','osphere-minimal-white','osphere-minimal-obsidian','osphere-minimal-spatial'];
var publishedTheme=allowedThemes.indexOf(cfg.theme)>=0?cfg.theme:'cinematic';
var theme=allowedThemes.indexOf(storedTheme)>=0?storedTheme:publishedTheme;
if(window.OSPHERE_EMBEDDED_PREVIEW)theme=publishedTheme;
 window.OSphereTheme=theme;
 window.OSPHERE_APP_ONLY=theme.indexOf('osphere-minimal')===0;
})();
