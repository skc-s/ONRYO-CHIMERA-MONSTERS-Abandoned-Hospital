(function(){
"use strict";
var $=function(id){return document.getElementById(id)};
window.addEventListener("error",function(e){
  var d=$("errBox")||document.createElement("div");d.id="errBox";
  d.textContent=(typeof t==="function"?t("エラー: "):"エラー: ")+(e.message||e.type);document.body.appendChild(d);
});
var reduced=window.matchMedia("(prefers-reduced-motion: reduce)").matches;
var DEFAULT_SETTINGS={bgmVol:0.9,sfxVol:0.9,mute:false,scare:1,sensitivity:1,invertY:false,
  brightness:1,flash:1,quality:(window.matchMedia&&matchMedia("(pointer:coarse)").matches?"mid":"high"),textScale:1,reduceFx:false,guide:true,autoRecruit:false,
  lang:"ja",stickSide:"left",stickFloat:false,stickX:0,stickY:0,stickSize:1,
  stickOpacity:0.92,stickDead:0.12,stickSens:1,fpsCap:"60",showFps:false,
  dockX:0,dockY:0,dockScale:1,dockOpacity:0.86,flicker:"weak",
  topX:0,topY:0,topScale:1,objX:0,objY:0,objScale:1,
  btnX:0,btnY:0,btnScale:1,stamX:0,stamY:0,stamScale:1};
var SETTINGS=Object.assign({},DEFAULT_SETTINGS);
var STICK_KEYS=["stickSide","stickFloat","stickX","stickY","stickSize",
  "stickOpacity","stickDead","stickSens"];
var LAYOUT_KEYS=STICK_KEYS.concat(["dockX","dockY","dockScale","dockOpacity",
  "topX","topY","topScale","objX","objY","objScale",
  "btnX","btnY","btnScale","stamX","stamY","stamScale"]);
/* pinch / slider size range per layout piece (single source of
   truth: sanitize, sliders and the pinch gesture all read this) */
var LAYOUT_SCALES={
  stick:{key:"stickSize",min:0.8,max:1.3},
  dock:{key:"dockScale",min:0.78,max:1.15},
  top:{key:"topScale",min:0.7,max:1.4},
  objective:{key:"objScale",min:0.7,max:1.4},
  buttons:{key:"btnScale",min:0.75,max:1.35},
  stamina:{key:"stamScale",min:0.6,max:1.6}};
var langChosen=false;
/* ================= I18N =================
   Japanese source strings are the keys; assets/i18n.js carries the
   other nine languages. Internal ids (species names etc.) stay
   Japanese — only display text goes through t()/dispName(), so
   changing language mid-game cannot break game state. Language,
   settings and progress autosave to localStorage (see SAVE below);
   where storage is unavailable (private mode, some file:// setups)
   the game simply runs session-only, as before. */
var LANGS=[["ja","日本語"],["en","English"],["zh-Hans","简体中文"],
  ["zh-Hant","繁體中文"],["ko","한국어"],["es","Español"],["fr","Français"],
  ["de","Deutsch"],["pt-BR","Português (Brasil)"],["ru","Русский"]];
function t(ja){
  var d=window.I18N&&window.I18N[SETTINGS.lang];
  return (d&&d[ja])||ja;
}
function tf(ja,vars){
  return t(ja).replace(/\{(\w+)\}/g,function(m,k){
    return vars&&vars[k]!=null?vars[k]:m});
}
function dispName(name){
  if(!name)return name;
  var d=window.I18N&&window.I18N[SETTINGS.lang];
  if(!d||!d[name]){
    if(name.indexOf("×")>=0)
      return name.split("×").map(dispName).join("×");
    var m=name.match(/^(.*)・(\d+)$/);
    if(m)return dispName(m[1])+"・"+m[2];
    return name;
  }
  return d[name];
}
/* display name for one individual: a chimera child keeps parent A's
   species name and body, so mark it （キメラ） everywhere it is shown;
   it is neither a plain individual nor a brand-new species, and the
   name never grows by joining parent names with "×" */
function monDispName(m){
  if(!m)return "";
  if(typeof isChimera==="function"&&isChimera(m))
    return tf("{name}（キメラ）",{name:dispName(m.baseSpecies||m.name)});
  return dispName(m.name);
}
function everOwned(name){
  return !!(typeof ownedSpecies!=="undefined"&&ownedSpecies[name])||
    (typeof party!=="undefined"&&party.some(function(m){
      return m.species===name||m.baseSpecies===name}));
}
/* hint/record masking: species you have owned show their name,
   the rest stay ？？？ until they have joined you once */
function maskSpeciesNames(text){
  var out=text;
  if(typeof SPECIES!=="undefined")
    Object.keys(SPECIES).map(function(k){return SPECIES[k].name})
      .sort(function(a,b){return b.length-a.length})
      .forEach(function(n){
        if(!everOwned(n))out=out.split(n).join("？？？");
      });
  return out;
}
function dispCond(cond){
  var out=cond;
  if(typeof SPECIES!=="undefined"){
    Object.keys(SPECIES).map(function(k){return SPECIES[k].name})
      .sort(function(a,b){return b.length-a.length})
      .forEach(function(n){out=out.split(n).join(dispName(n))});
  }
  return out;
}
function dispRarity(txt){
  if(!txt)return "";
  return txt.replace(/とてもレア|裏ボス|レア|ボス|キメラ|特殊/g,function(w){return t(w)});
}
function abName(a){return t(ABILITIES[a].name)}
function abShort(a){return t(ABILITIES[a].short)}
function abDesc(a){return t(ABILITIES[a].desc)}
function applyStaticI18n(){
  document.documentElement.lang=SETTINGS.lang;
  document.body.classList.toggle("lang-long",
    ["es","fr","de","pt-BR","ru"].indexOf(SETTINGS.lang)>=0);
  document.title=t("怨霊キメラモンスターズ 廃病院編 ― 相棒スライムと脱出する夜");
  document.querySelectorAll("[data-i18n]").forEach(function(el){
    el.textContent=t(el.getAttribute("data-i18n"));
  });
  var h1=$("gameTitle");
  if(SETTINGS.lang==="ja")
    h1.innerHTML='<span class="blood">怨霊</span>キメラモンスターズ';
  else h1.textContent=t("怨霊キメラモンスターズ");
  $("btnLog").setAttribute("aria-label",t("記録を見る"));
  $("btnMute").setAttribute("aria-label",t("音のオン・オフ"));
  $("btnPause").setAttribute("aria-label",t("一時停止"));
  $("btnFlash").setAttribute("aria-label",t("懐中電灯"));
  $("btnCloseDetail").setAttribute("aria-label",t("モンスター詳細を閉じる"));
  $("btnCloseMonDetail").setAttribute("aria-label",t("詳細を閉じる"));
  $("langTitle").textContent=t("言語を選んでください");
  $("langSub").textContent=SETTINGS.lang==="ja"?"Choose your language":
    t("設定でいつでも変更できます");
}
function refreshLabelsI18n(){
  if(typeof party!=="undefined")party.forEach(function(m){
    if(m.label)setAllyLabel(m)});
  if(typeof enemies!=="undefined")enemies.forEach(updateEnemyLabel);
  if(typeof boss!=="undefined"&&boss.label)
    boss.label.userData.setText(dispName(boss.name),t("大きな怨霊"),"#f2d8c8");
  if(typeof DOCS!=="undefined")DOCS.forEach(function(d){
    if(d.label)d.label.userData.setText(
      t(docsRead[d.id]?"書類（読了）":"書類"),"",
      docsRead[d.id]?"#9fb4a8":"#ffe9c4")});
  if(typeof vaccineLabel!=="undefined"&&vaccineLabel)
    vaccineLabel.userData.setText(t("キメラ解除のワクチン"),
      t("✦ 光っている"),"#c8f4ff");
  if(typeof refreshSignsI18n==="function")refreshSignsI18n();
  var bn=$("bossName");
  if(bn&&typeof boss!=="undefined")bn.textContent=dispName(boss.name);
}
function setLanguage(code){
  SETTINGS.lang=code;langChosen=true;
  applyStaticI18n();
  if(typeof STAGES!=="undefined"){
    var ov=typeof objectiveOverride!=="undefined"&&objectiveOverride;
    $("objectiveText").textContent=t(
      $("objectiveText").dataset.ja||STAGES[stage].obj);
    var hintEl=$("hint");
    if(hintEl&&hintEl.dataset.ja)hintEl.textContent=t(hintEl.dataset.ja);
  }
  refreshLabelsI18n();
  if(typeof refreshSelectedUI==="function"&&typeof party!=="undefined")
    refreshSelectedUI();
  if(state==="settings")renderSettings();
  else if(state==="log")renderLog();
  else if(state==="party"){
    if(!$("partyScreen").classList.contains("hidden"))renderParty();
    if(!$("swapScreen").classList.contains("hidden"))renderSwap();
  }
  else if(state==="tutorial")renderTutorial();
  else if(state==="story")renderStory();
  else if(state==="warn")renderWarn();
  if(typeof activeRecruit!=="undefined"&&activeRecruit)renderRecruit();
  updateKeyHints();
  refreshTitleSaveUI();
  autosave();
}
function buildLangGrid(el,current){
  el.innerHTML=LANGS.map(function(l){
    return '<button type="button" data-lang="'+l[0]+'" lang="'+l[0]+'"'+
      (l[0]===current?' class="on"':"")+">"+l[1]+"</button>";
  }).join("");
}

var DEFAULT_BINDS={up:"KeyW",down:"KeyS",left:"KeyA",right:"KeyD",dash:"ShiftLeft",
  deploy:"KeyQ",slot1:"Digit1",slot2:"Digit2",slot3:"Digit3",cycle:"KeyR",
  interact:"KeyE",recruit:"KeyE",decline:"KeyX",hide:"KeyC",flashlight:"KeyF",
  pause:"Escape"};
var KEYBINDS=Object.assign({},DEFAULT_BINDS);
var KEY_ACTIONS=[
 ["up","前へ移動"],["down","後ろへ移動"],["left","左へ移動"],["right","右へ移動"],
 ["dash","ダッシュ（押しっぱなし）"],["deploy","全員配置／全員回収"],
 ["slot1","1枠目を配置／回収"],["slot2","2枠目を配置／回収"],["slot3","3枠目を配置／回収"],
 ["cycle","選択を順送り"],["interact","調べる／話す／読む"],
 ["recruit","仲間にする"],["decline","見逃す"],
 ["hide","しゃがむ／隠れる"],["flashlight","懐中電灯"],["pause","ポーズ"]];
function keyLabel(code){
  var map={ShiftLeft:"Shift",ShiftRight:"右Shift",Escape:"Esc",Space:"Space",
    ArrowUp:"↑",ArrowDown:"↓",ArrowLeft:"←",ArrowRight:"→",Enter:"Enter",
    ControlLeft:"Ctrl",AltLeft:"Alt",Tab:"Tab"};
  if(map[code])return map[code];
  if(code.indexOf("Key")===0)return code.slice(3);
  if(code.indexOf("Digit")===0)return code.slice(5);
  return code;
}

/* ================= SAVE (autosave to localStorage) =================
   Two versioned keys. The save key holds collection meta (records,
   documents, dex, true-end, unlocked modes, clear marks) and
   progress (stage checkpoint, party, boss clears, partner state —
   what 続きから resumes, at that stage's checkpoint with monsters
   recalled). Settings/language/keybinds (incl. stick/dock layout)
   live in their own key, written on every autosave, so deleting
   the save erases progress/meta only and every setting survives
   the deletion and a reload. The save key still carries a copy of
   the settings for older builds; on load the newer of the two
   copies wins, and a save-only settings copy (older build) is
   migrated into the settings key. A corrupt or foreign save is
   ignored and the game boots fresh. Storage failures (private
   mode, some file:// environments) never block play. */
var SAVE_KEY="onryo-chimera-monsters-save-v1";
var SETTINGS_KEY="onryo-chimera-monsters-settings-v1";
/* スライムと一緒モード: unlocked by petting the true-end title slime
   until it has spoken 5 times. Solo with the partner: no recruiting,
   no fusion, no swapping — the dock holds the slime alone.
   Solo tuning (barely-clearable, the balance baseline): safe zone a
   little wider than a normal monster's but narrower than a chimera's,
   intercepts faster than normal, boss damage at chimera class. */
var slimeModeUnlocked=false,slimeModeSelected=false,slimeMode=false;
var slimeNormalCleared=false,titlePetCount=0;
/* four separate runs: 通常 / 通常ハード / スライムと一緒 / 最強スライム.
   Progress (stage, party, boss clears, partner, time) is per mode;
   dex, unlocks, clear records, settings and language are shared.
   通常ハード unlocks after the normal-mode surface clear (総長撃破)
   and exists only for the party mode. */
var hardSelected=false,hardMode=false;
var MODE_KEYS=["party","partyHard","slime","strongest"];
function emptyClearRecords(){
  var out={};
  MODE_KEYS.forEach(function(k){
    out[k]={surface:false,escape:false,trueEnd:false,bad1:false,bad2:false}});
  return out;
}
var clearRecords=emptyClearRecords();
var endingsSeen={surface:false,escape:false,trueEnd:false,bad1:false,bad2:false};
var discoveredCombos={};
function selectedModeKey(){
  return slimeModeSelected?(strongestSelected?"strongest":"slime"):
    hardSelected?"partyHard":"party";
}
function currentModeKey(){
  return slimeMode?(strongestMode?"strongest":"slime"):
    hardMode?"partyHard":"party";
}
function setSelectedMode(key){
  slimeModeSelected=key==="slime"||key==="strongest";
  strongestSelected=key==="strongest";
  hardSelected=key==="partyHard";
}
function modeLabel(key){
  return t(key==="partyHard"?"通常ハード":
    key==="slime"?"スライムと一緒":
    key==="strongest"?"★ 最強スライム":"通常モード");
}
function hardUnlocked(){
  return !!(clearRecords.party.surface||
    (typeof trueEndCleared!=="undefined"&&trueEndCleared));
}
function modeUnlocked(key){
  if(key==="party")return true;
  if(key==="partyHard")return hardUnlocked();
  return !!slimeModeUnlocked;
}
function progressForMode(key){
  return saveData&&saveData.progressByMode?
    saveData.progressByMode[key]||null:null;
}
function trueEndHintVisible(){
  return !endingsSeen.trueEnd&&
    (endingsSeen.escape||endingsSeen.surface||
     endingsSeen.bad1||endingsSeen.bad2);
}
function soloPartner(m){return !!(slimeMode&&m&&m.partner)}
/* 最強スライム: unlocks together with スライムと一緒モード (no dex
   condition). One slime with the work of three-plus: huge safe zone,
   roar/curse/stun immunity, chimera-plus attack, and up to four
   chosen abilities (four preselected, tap to swap). */
var strongestSelected=false,strongestMode=false,strongestCleared=false;
var STRONGEST_DEFAULT=["range","triple","light","speed"];
var strongestAbilities=STRONGEST_DEFAULT.slice();
function strongestUnlocked(){return !!slimeModeUnlocked}
function strongestPartner(m){return !!(strongestMode&&soloPartner(m))}
var saveData=null,saveAvailable=true,runActive=false;
/* once the player deletes the save, nothing may write it back —
   not a pending autosave, not the pagehide/visibility flush that
   fires during the reload back to the initial state */
var saveDeleted=false;
var saveChipTimer=null,autosaveTimer=null;
function isObj(v){return !!v&&typeof v==="object"&&!Array.isArray(v)}
function sNum(v,def,min,max){
  v=+v;if(!isFinite(v))return def;
  return Math.max(min,Math.min(max,v));
}
function sBoolObj(v){
  var out={};if(!isObj(v))return out;
  Object.keys(v).slice(0,200).forEach(function(k){if(v[k])out[k]=true});
  return out;
}
function sanitizeSettings(v){
  var out=Object.assign({},DEFAULT_SETTINGS);
  if(!isObj(v))return out;
  Object.keys(DEFAULT_SETTINGS).forEach(function(k){
    var d=DEFAULT_SETTINGS[k],val=v[k];
    if(typeof d==="number"&&isFinite(+val))out[k]=+val;
    else if(typeof d==="boolean"&&typeof val==="boolean")out[k]=val;
    else if(typeof d==="string"&&typeof val==="string")out[k]=val;
  });
  if(!LANGS.some(function(l){return l[0]===out.lang}))out.lang="ja";
  if(out.stickSide!=="right")out.stickSide="left";
  if(["low","mid","high"].indexOf(out.quality)<0)out.quality="mid";
  if(["60","90","120","max"].indexOf(out.fpsCap)<0)out.fpsCap="60";
  if(["off","weak","normal","strong"].indexOf(out.flicker)<0)out.flicker="weak";
  out.scare=Math.round(sNum(out.scare,1,0,2));
  out.stickX=sNum(out.stickX,0,0,240);out.stickY=sNum(out.stickY,0,0,200);
  out.dockX=sNum(out.dockX,0,-320,320);out.dockY=sNum(out.dockY,0,0,220);
  out.topX=sNum(out.topX,0,-40,420);out.topY=sNum(out.topY,0,-16,320);
  out.objX=sNum(out.objX,0,-420,420);out.objY=sNum(out.objY,0,-20,320);
  out.btnX=sNum(out.btnX,0,-420,180);out.btnY=sNum(out.btnY,0,-320,180);
  out.stamX=sNum(out.stamX,0,-420,420);out.stamY=sNum(out.stamY,0,-320,320);
  out.dockScale=sNum(out.dockScale,1,0.78,1.15);
  out.topScale=sNum(out.topScale,1,0.7,1.4);
  out.objScale=sNum(out.objScale,1,0.7,1.4);
  out.btnScale=sNum(out.btnScale,1,0.75,1.35);
  out.stamScale=sNum(out.stamScale,1,0.6,1.6);
  out.dockOpacity=sNum(out.dockOpacity,0.86,0.35,1);
  out.stickSize=sNum(out.stickSize,1,0.8,1.3);
  out.stickOpacity=sNum(out.stickOpacity,0.92,0.35,1);
  out.stickDead=sNum(out.stickDead,0.12,0,0.3);
  out.stickSens=sNum(out.stickSens,1,0.6,1.6);
  out.sensitivity=sNum(out.sensitivity,1,0.5,2);
  out.bgmVol=sNum(out.bgmVol,0.9,0,1);out.sfxVol=sNum(out.sfxVol,0.9,0,1);
  out.brightness=sNum(out.brightness,1,0.7,1.4);
  out.flash=sNum(out.flash,1,0.5,1.8);
  out.textScale=sNum(out.textScale,1,0.85,1.3);
  return out;
}
function sanitizeBinds(v){
  var out=Object.assign({},DEFAULT_BINDS);
  if(!isObj(v))return out;
  Object.keys(DEFAULT_BINDS).forEach(function(k){
    if(typeof v[k]==="string"&&/^[A-Za-z0-9]{1,24}$/.test(v[k]))out[k]=v[k];
  });
  return out;
}
function sanitizeProgress(rp,modeKey){
  if(!isObj(rp)||!Array.isArray(rp.party))return null;
  var prog={
    stage:Math.round(sNum(rp.stage,0,0,14)),
    subIdx:Math.round(sNum(rp.subIdx,0,0,6)),
    playTime:sNum(rp.playTime,0,0,1e7),
    floor1Clear:!!rp.floor1Clear,floor2Clear:!!rp.floor2Clear,
    hiddenClear:!!rp.hiddenClear,gameCleared:!!rp.gameCleared,
    bossIntroSeen:sBoolObj(rp.bossIntroSeen),
    fusionCount:Math.round(sNum(rp.fusionCount,0,0,1e6)),
    fusionDone:!!rp.fusionDone,
    selectedId:isFinite(+rp.selectedId)?+rp.selectedId:null,
    nextMonId:Math.round(sNum(rp.nextMonId,1,1,1e6)),
    vaccineUsed:!!rp.vaccineUsed,slimeRestored:!!rp.slimeRestored,
    slimeMode:modeKey==="slime"||modeKey==="strongest",
    strongestMode:modeKey==="strongest",
    hardMode:modeKey==="partyHard",
    party:rp.party.filter(isObj).slice(0,80)
  };
  if(!prog.party.length)return null;
  /* boss clears form a chain (院長→執刀医→総長→納棺師): a save
     whose flags disagree (older build, hand-edited, partial write)
     is pulled back to the last consistent point, so 続きから can
     never resume past a boss that was not beaten — in particular
     gameCleared (表クリア) can never be true before 夜の総長. */
  if(!prog.floor1Clear)prog.floor2Clear=false;
  if(!prog.floor2Clear)prog.gameCleared=false;
  if(!prog.gameCleared)prog.hiddenClear=false;
  var maxStage=!prog.floor1Clear?4:!prog.floor2Clear?7:
    !prog.gameCleared?10:!prog.hiddenClear?13:14;
  if(prog.stage>maxStage)prog.stage=maxStage;
  /* a fusion already done (count, a chimera in the party, or past
     the ward) completes the first fusion mission on load, however
     the fusion was reached */
  if(prog.fusionCount>0||prog.stage>3||
     prog.party.some(function(m){
       return (+m.depth||0)>0||m.species==="キメラ"||
         m.species==="なれのはて"}))
    prog.fusionDone=true;
  return prog;
}
function sanitizeSave(raw){
  if(!isObj(raw)||raw.version!==1)return null;
  var meta=isObj(raw.meta)?raw.meta:{};
  var story=[];
  if(Array.isArray(meta.storyLog))
    story=meta.storyLog.filter(function(e){
      return isObj(e)&&typeof e.title==="string"&&typeof e.body==="string";
    }).slice(0,120).map(function(e){
      return{title:e.title.slice(0,200),body:e.body.slice(0,8000)}});
  var byMode={party:null,partyHard:null,slime:null,strongest:null};
  if(isObj(raw.progressByMode)){
    MODE_KEYS.forEach(function(k){
      byMode[k]=sanitizeProgress(raw.progressByMode[k],k)});
  }else if(isObj(raw.progress)){
    /* legacy single progress: it belongs to the mode it was played
       in (normally 通常モード); the other modes start empty */
    var legacyKey=raw.progress.slimeMode?
      (raw.progress.strongestMode?"strongest":"slime"):"party";
    byMode[legacyKey]=sanitizeProgress(raw.progress,legacyKey);
  }
  var records=emptyClearRecords();
  if(isObj(meta.clearRecords))
    MODE_KEYS.forEach(function(k){
      var r=meta.clearRecords[k];
      if(isObj(r))records[k]={surface:!!r.surface,escape:!!r.escape,
        trueEnd:!!r.trueEnd,bad1:!!r.bad1,bad2:!!r.bad2};
    });
  /* legacy clear marks: mode unknown for the true end, so it is
     credited to 通常モード; unknown routes stay un-cleared */
  if(meta.trueEndCleared){
    records.party.trueEnd=true;records.party.surface=true;
  }
  if(meta.slimeNormalCleared){
    records.slime.surface=true;records.slime.escape=true}
  if(meta.strongestCleared){
    records.strongest.surface=true;records.strongest.escape=true}
  MODE_KEYS.forEach(function(k){
    var pr=byMode[k];
    if(pr&&pr.gameCleared)records[k].surface=true;
    if(records[k].trueEnd)records[k].surface=true;
  });
  var seen={surface:false,escape:false,trueEnd:false,bad1:false,bad2:false};
  if(isObj(meta.endingsSeen))
    Object.keys(seen).forEach(function(k){seen[k]=!!meta.endingsSeen[k]});
  if(meta.trueEndCleared)seen.trueEnd=true;
  if(meta.slimeNormalCleared||meta.strongestCleared){
    seen.surface=true;seen.escape=true}
  MODE_KEYS.forEach(function(k){
    if(records[k].escape)seen.escape=true;
    if(records[k].trueEnd)seen.trueEnd=true;
    if(records[k].bad1)seen.bad1=true;
    if(records[k].bad2)seen.bad2=true;
  });
  var selMode=MODE_KEYS.indexOf(meta.selectedMode)>=0?meta.selectedMode:
    meta.slimeModeSelected?(meta.strongestSelected?"strongest":"slime"):
    "party";
  return{
    version:1,
    savedAt:isFinite(+raw.savedAt)?+raw.savedAt:0,
    settings:sanitizeSettings(raw.settings),
    keybinds:sanitizeBinds(raw.keybinds),
    langChosen:!!raw.langChosen,
    meta:{
      trueEndCleared:!!meta.trueEndCleared,
      slimeModeUnlocked:!!meta.slimeModeUnlocked,
      slimeModeSelected:!!meta.slimeModeSelected,
      slimeNormalCleared:!!meta.slimeNormalCleared,
      titlePetCount:Math.round(sNum(meta.titlePetCount,0,0,1e6)),
      strongestSelected:!!meta.strongestSelected,
      strongestCleared:!!meta.strongestCleared,
      strongestAbilities:Array.isArray(meta.strongestAbilities)?
        meta.strongestAbilities.filter(function(a){
          return typeof a==="string"}).slice(0,4):null,
      tutorialSeen:!!meta.tutorialSeen,
      docsRead:sBoolObj(meta.docsRead),
      dexSeen:sBoolObj(meta.dexSeen),
      owned:sBoolObj(meta.owned),
      defeated:sBoolObj(meta.defeated),
      fused:sBoolObj(meta.fused),
      discoveredCombos:sBoolObj(meta.discoveredCombos),
      clearRecords:records,
      endingsSeen:seen,
      selectedMode:selMode,
      storyLog:story
    },
    progressByMode:byMode,
    progress:byMode[selMode]
  };
}
function loadSaveData(){
  try{
    var raw=window.localStorage.getItem(SAVE_KEY);
    if(!raw)return null;
    return sanitizeSave(JSON.parse(raw));
  }catch(e){
    /* corrupt JSON boots fresh; a throwing storage means unavailable */
    if(e&&e.name==="SyntaxError")return null;
    saveAvailable=false;return null;
  }
}
/* settings store: the full settings set (language, volumes,
   screen, controls, keybinds, stick/dock layout position, size
   and opacity) under its own key, independent of the save */
function loadSettingsStore(){
  try{
    var raw=window.localStorage.getItem(SETTINGS_KEY);
    if(!raw)return null;
    var data=JSON.parse(raw);
    if(!isObj(data)||data.version!==1)return null;
    return{savedAt:isFinite(+data.savedAt)?+data.savedAt:0,
      settings:sanitizeSettings(data.settings),
      keybinds:sanitizeBinds(data.keybinds),
      langChosen:!!data.langChosen};
  }catch(e){return null}
}
function writeSettingsStore(){
  try{
    window.localStorage.setItem(SETTINGS_KEY,JSON.stringify({
      version:1,savedAt:Date.now(),
      settings:Object.assign({},SETTINGS),
      keybinds:Object.assign({},KEYBINDS),
      langChosen:langChosen}));
    return true;
  }catch(e){return false}
}
function serializeMon(m){
  return{id:m.id,name:m.name,species:m.species,
    baseSpecies:m.baseSpecies||m.species,
    traits:JSON.parse(JSON.stringify(m.traits)),
    abilities:capAbilities(m.abilities),parents:m.parents||null,
    rarityText:m.rarityText||"",location:m.location,
    lineage:(m.lineage||[m.species]).slice(),depth:m.depth||0,
    partner:!!m.partner,leftParty:!!m.leftParty,
    reunited:!!m.reunited,restored:!!m.restored};
}
function snapshotProgress(){
  return{
    stage:stage,subIdx:subIdx,playTime:Math.round(playTime*10)/10,
    floor1Clear:floor1Clear,floor2Clear:floor2Clear,
    hiddenClear:hiddenClear,gameCleared:gameCleared,
    bossIntroSeen:Object.assign({},bossIntroSeen),
    fusionCount:fusionCount,fusionDone:!!fusionDone,selectedId:selectedId,
    nextMonId:nextMonId,vaccineUsed:vaccineUsed,
    slimeRestored:slimeRestored,slimeMode:slimeMode,strongestMode:strongestMode,
    hardMode:hardMode,
    party:party.map(serializeMon)
  };
}
function collectSave(){
  var byMode={party:null,partyHard:null,slime:null,strongest:null};
  if(saveData&&saveData.progressByMode)
    MODE_KEYS.forEach(function(k){
      byMode[k]=saveData.progressByMode[k]||null});
  if(runActive)byMode[currentModeKey()]=snapshotProgress();
  return{
    version:1,savedAt:Date.now(),
    settings:Object.assign({},SETTINGS),
    keybinds:Object.assign({},KEYBINDS),
    langChosen:langChosen,
    meta:{
      trueEndCleared:typeof trueEndCleared!=="undefined"&&!!trueEndCleared,
      slimeModeUnlocked:slimeModeUnlocked,
      slimeModeSelected:slimeModeSelected,
      slimeNormalCleared:slimeNormalCleared,
      titlePetCount:titlePetCount,
      strongestSelected:strongestSelected,
      strongestCleared:strongestCleared,
      strongestAbilities:strongestAbilities.slice(),
      tutorialSeen:typeof tutorialSeen!=="undefined"&&!!tutorialSeen,
      docsRead:typeof docsRead!=="undefined"?Object.assign({},docsRead):{},
      dexSeen:typeof dexSeen!=="undefined"?Object.assign({},dexSeen):{},
      owned:typeof ownedSpecies!=="undefined"?Object.assign({},ownedSpecies):{},
      defeated:typeof defeatedSpecies!=="undefined"?Object.assign({},defeatedSpecies):{},
      fused:typeof fusedSpecies!=="undefined"?Object.assign({},fusedSpecies):{},
      discoveredCombos:Object.assign({},discoveredCombos),
      clearRecords:JSON.parse(JSON.stringify(clearRecords)),
      endingsSeen:Object.assign({},endingsSeen),
      selectedMode:selectedModeKey(),
      storyLog:typeof storyLog!=="undefined"?storyLog.slice():[]
    },
    progressByMode:byMode,
    progress:byMode[selectedModeKey()]
  };
}
function showSaveChip(){
  var chip=$("saveChip");if(!chip)return;
  chip.textContent=t("保存しました");
  chip.classList.add("show");
  clearTimeout(saveChipTimer);
  saveChipTimer=setTimeout(function(){chip.classList.remove("show")},1400);
}
function writeSave(showChip){
  if(saveDeleted)return false;
  if(autosaveTimer){
    if(window.cancelIdleCallback)cancelIdleCallback(autosaveTimer);
    clearTimeout(autosaveTimer);autosaveTimer=null;
  }
  var data=collectSave();
  /* settings first, under their own key: even if the save write
     fails, the settings set is kept */
  writeSettingsStore();
  try{
    window.localStorage.setItem(SAVE_KEY,JSON.stringify(data));
    saveAvailable=true;
  }catch(e){saveAvailable=false;return false}
  saveData=data;
  if(showChip!==false)showSaveChip();
  refreshTitleSaveUI();
  return true;
}
function autosave(){
  if(saveDeleted)return;
  /* never block the frame that triggered it (recruit, fusion,
     stage change): write on idle time, coalescing bursts.
     pagehide/visibilitychange flush synchronously. */
  if(autosaveTimer)return;
  var run=function(){autosaveTimer=null;writeSave(true)};
  if(window.requestIdleCallback)
    autosaveTimer=requestIdleCallback(run,{timeout:700});
  else autosaveTimer=setTimeout(run,180);
}
function autosaveSoon(){autosave()}
function refreshTitleSaveUI(){
  var btn=$("btnContinue"),start=$("btnStart"),info=$("titleSaveInfo");
  if(!btn||!start)return;
  if(!modeUnlocked(selectedModeKey()))setSelectedMode("party");
  var prog=progressForMode(selectedModeKey());
  btn.classList.toggle("hidden",!prog);
  btn.textContent=t("▶ 続きから");
  start.textContent=t(prog?"最初から":"▶　脱出をはじめる");
  if(info){
    info.classList.toggle("hidden",!prog);
    if(prog&&typeof STAGES!=="undefined")
      info.textContent=modeLabel(selectedModeKey())+"　"+
        tf("続き：{obj}／仲間 {n} 体",
          {obj:t(STAGES[prog.stage].obj),n:prog.party.length});
  }
  refreshModeUI();
}
function clearStarsHtml(){
  /* three stars per mode: 通常脱出 / バッド / トゥルー. The bad star
     lights half at a time: bad1 (なれのはて) = left half, bad2
     (ワクチン解除後) = right half; both complete it. */
  return MODE_KEYS.filter(modeUnlocked).map(function(k){
    var r=clearRecords[k];
    var badDone=!!(r.bad1&&r.bad2);
    var all=!!r.escape&&badDone&&!!r.trueEnd;
    function star(done,label){
      return '<span class="clearStar'+(done?" done":"")+'" title="'+
        esc(t(label))+'"><span class="starGlyph">'+(done?"★":"☆")+
        '</span><small>'+esc(t(label))+"</small></span>";
    }
    var badStar;
    if(badDone)badStar=star(true,"バッド");
    else if(r.bad1||r.bad2)
      badStar='<span class="clearStar half'+(r.bad2&&!r.bad1?" halfR":"")+
        '" title="'+esc(t("バッド"))+'"><span class="starGlyph">☆'+
        '<span class="starHalf">★</span></span><small>'+
        esc(t("バッド"))+"</small></span>";
    else badStar=star(false,"バッド");
    return '<div class="clearRow'+(all?" allClear":"")+
      '"><span class="clearMode">'+esc(modeLabel(k))+
      '</span><span class="clearStars">'+
      star(!!r.escape,"脱出")+badStar+star(!!r.trueEnd,"真")+
      "</span></div>";
  }).join("");
}
function refreshModeUI(){
  var srow=$("slimeModeRow");
  if(srow){
    /* mode choice is always on the title (通常モード alone until
       the others unlock), so the current mode is never a guess */
    srow.classList.remove("hidden");
    var sel=selectedModeKey();
    [["btnModeParty","party"],["btnModeHard","partyHard"],
     ["btnModeSlime","slime"],["btnModeStrongest","strongest"]
    ].forEach(function(cfg){
      var b=$(cfg[0]);if(!b)return;
      b.classList.toggle("hidden",!modeUnlocked(cfg[1]));
      b.classList.toggle("on",sel===cfg[1]);
    });
  }
  var stars=$("titleClearStars");
  if(stars){
    var html=clearStarsHtml();
    /* only show once something is cleared or a second mode exists */
    var anyClear=MODE_KEYS.some(function(k){
      var r=clearRecords[k];
      return r.escape||r.trueEnd||r.bad1||r.bad2});
    stars.classList.remove("hidden");
    if(stars._html!==html){stars._html=html;stars.innerHTML=html}
  }
  var hint=$("titleTrueHint");
  if(hint){
    var petHint=typeof trueEndCleared!=="undefined"&&trueEndCleared&&!slimeModeUnlocked;
    hint.classList.toggle("hidden",!(petHint||trueEndHintVisible()));
    hint.textContent=petHint?t("＊アオスライムをなでてみよう。"):
      t("＊手術エリアの非常階段を、総長を倒した後に行ってみよう。");
  }
}
function applyTrueClearedTitle(){
  if(typeof trueEndCleared==="undefined"||!trueEndCleared)return;
  $("titleScreen").classList.add("true-cleared");
  $("titleSlimeBubble").textContent=t("約束、守れたね！");
  var wrap=$("titleSlimeWrap");
  wrap.setAttribute("role","button");
  wrap.setAttribute("tabindex","0");
  wrap.setAttribute("aria-label",t("アオスライムをなでる"));
}
function speciesTraitsByName(name){
  var found=null;
  Object.keys(SPECIES).forEach(function(k){
    if(SPECIES[k].name===name)found=SPECIES[k].traits});
  return found;
}
function applyProgress(prog){
  if(!prog)return;
  floor1Clear=prog.floor1Clear;floor2Clear=prog.floor2Clear;
  hiddenClear=prog.hiddenClear;gameCleared=prog.gameCleared;
  bossIntroSeen=Object.assign({},prog.bossIntroSeen);
  fusionCount=prog.fusionCount;playTime=prog.playTime;
  fusionDone=!!prog.fusionDone;
  vaccineUsed=prog.vaccineUsed;slimeRestored=prog.slimeRestored;
  slimeMode=!!prog.slimeMode;
  strongestMode=!!(prog.strongestMode&&slimeMode);
  hardMode=!!(prog.hardMode&&!slimeMode);
  document.body.classList.toggle("slime-mode",slimeMode);
  if(typeof DEX!=="undefined")
    DEX["アオスライム"].desc=slimeRestored?SLIME_DEX_RESTORED:SLIME_DEX_NORMAL;
  party.slice().forEach(removeAlly);
  party=[];nextMonId=1;
  fuseSel={a:null,b:null};swapSel={standby:null,hand:null};
  var usedIds={},handCount=0;
  prog.party.forEach(function(sm){
    if(typeof sm.species!=="string"||!sm.species)return;
    /* slime-together runs hold the partner alone, whatever an older
       or hand-edited save claims */
    if(slimeMode&&!sm.partner)return;
    /* normalize older saves: chimera names used to grow by joining
       parent names with "×" and abilities could reach five or more.
       The display name becomes the base species name again and
       abilities are trimmed to the priority four. Split-era
       parentData is simply ignored. */
    function baseOf(v){
      if(typeof v!=="string")return null;
      var seg=v.split("×")[0].trim().replace(/・\d+$/,"");
      return speciesTraitsByName(seg)?seg:null;
    }
    var rawName=typeof sm.name==="string"&&sm.name?sm.name:sm.species;
    var base=baseOf(sm.baseSpecies)||baseOf(sm.species)||baseOf(rawName)||
      (Array.isArray(sm.lineage)?sm.lineage.map(baseOf).filter(Boolean)[0]:null)||
      sm.species.split("×")[0].trim();
    var exactBoss=!!(typeof BOSS_POWER!=="undefined"&&BOSS_POWER[sm.species])&&
      rawName===sm.species;
    var depth=Math.round(sNum(sm.depth,0,0,99));
    var isChimeraSave=sm.species==="キメラ"||sm.species.indexOf("×")>=0||
      (depth>0&&!exactBoss&&sm.species!=="なれのはて"&&!sm.partner);
    var species=isChimeraSave?"キメラ":base;
    var name=isChimeraSave?base:
      (rawName.indexOf("×")>=0?base:rawName);
    var parents=null;
    if(typeof sm.parents==="string"&&sm.parents)
      parents=sm.parents.split("×").map(function(p){
        return baseOf(p)||p.trim()}).join(" × ");
    var lineage=[];
    (Array.isArray(sm.lineage)?sm.lineage:[]).forEach(function(x){
      var bx=baseOf(x);
      if(bx&&lineage.indexOf(bx)<0)lineage.push(bx);
    });
    if(lineage.indexOf(base)<0)lineage.unshift(base);
    var traits=isObj(sm.traits)&&typeof sm.traits.body==="string"?
      JSON.parse(JSON.stringify(sm.traits)):
      JSON.parse(JSON.stringify(speciesTraitsByName(base)||
        SPECIES.slime.traits));
    var abilities=capAbilities(Array.isArray(sm.abilities)?sm.abilities:[]);
    if(!abilities.length)abilities=["speed"];
    var loc=sm.location==="standby"?"standby":
      sm.location==="left"?"left":"hand";
    if(loc==="hand"&&handCount>=MAX_HAND&&!sm.partner)loc="standby";
    if(loc==="hand")handCount++;
    var m=createAlly(name,species,traits,abilities,parents,
      typeof sm.rarityText==="string"?sm.rarityText:"",
      loc,lineage,depth,!!sm.partner);
    m.baseSpecies=base;
    if(isFinite(+sm.id)&&+sm.id>0&&!usedIds[+sm.id]){
      m.id=+sm.id;usedIds[m.id]=true;
    }
    m.leftParty=!!sm.leftParty||loc==="left";
    m.reunited=!!sm.reunited;m.restored=!!sm.restored;
    if(m.leftParty)m.location="left";
  });
  if(!party.length){resetParty();return}
  nextMonId=Math.max(prog.nextMonId||1,
    party.reduce(function(mx,m){return Math.max(mx,m.id)},0)+1);
  selectedId=monById(prog.selectedId)?prog.selectedId:
    (handMons()[0]?handMons()[0].id:null);
  party.forEach(function(m){
    if(m.parents){
      var ps=m.parents.split("×").map(function(x){return x.trim()});
      if(ps.length===2)discoveredCombos[comboKey(ps[0],ps[1],
        m.species==="キメラ"?m.baseSpecies:m.species)]=true;
    }
  });
  layoutStandby();
  refreshSelectedUI();
}
function comboKey(a,b,result){
  var pair=[a,b].sort();
  return pair[0]+"×"+pair[1]+"→"+result;
}
function restoreLeftPartnerVisual(){
  var m=leftPartner();if(!m)return;
  var reunited=m.reunited;
  m.leftParty=false;m.location="hand";
  partnerLeavesForExit();
  m.reunited=reunited;
}
function applyLoadedSave(){
  var stored=loadSettingsStore();
  saveData=loadSaveData();
  if(!saveData){
    /* no save (fresh boot, or just deleted): the settings store
       alone restores language/settings/keybinds, so a deleted
       save still boots straight to the title in the kept setup */
    if(stored){
      SETTINGS=Object.assign({},stored.settings);
      KEYBINDS=Object.assign({},stored.keybinds);
      langChosen=stored.langChosen;
    }else if(isTouch)SETTINGS.quality="mid";
    refreshTitleSaveUI();return;
  }
  SETTINGS=Object.assign({},saveData.settings);
  KEYBINDS=Object.assign({},saveData.keybinds);
  langChosen=saveData.langChosen;
  if(stored&&stored.savedAt>=saveData.savedAt){
    SETTINGS=Object.assign({},stored.settings);
    KEYBINDS=Object.assign({},stored.keybinds);
    langChosen=langChosen||stored.langChosen;
  }else{
    /* settings only in the save (older build): migrate them into
       the settings key so a later save deletion keeps them */
    writeSettingsStore();
  }
  trueEndCleared=saveData.meta.trueEndCleared;
  slimeModeUnlocked=!!saveData.meta.slimeModeUnlocked;
  slimeModeSelected=!!saveData.meta.slimeModeSelected;
  slimeNormalCleared=!!saveData.meta.slimeNormalCleared;
  titlePetCount=saveData.meta.titlePetCount||0;
  strongestSelected=!!saveData.meta.strongestSelected;
  strongestCleared=!!saveData.meta.strongestCleared;
  clearRecords=JSON.parse(JSON.stringify(saveData.meta.clearRecords));
  endingsSeen=Object.assign({},saveData.meta.endingsSeen);
  discoveredCombos=Object.assign({},saveData.meta.discoveredCombos);
  setSelectedMode(saveData.meta.selectedMode||"party");
  if(!modeUnlocked(selectedModeKey()))setSelectedMode("party");
  if(saveData.meta.strongestAbilities)
    strongestAbilities=capAbilities(saveData.meta.strongestAbilities);
  tutorialSeen=saveData.meta.tutorialSeen;
  docsRead=Object.assign({},saveData.meta.docsRead);
  function normMetaKeys(obj){
    var out={};
    Object.keys(obj||{}).forEach(function(k){
      out[k.split("×")[0].trim().replace(/・\d+$/,"")]=obj[k];
    });
    return out;
  }
  dexSeen=normMetaKeys(saveData.meta.dexSeen);
  ownedSpecies=normMetaKeys(saveData.meta.owned);
  defeatedSpecies=normMetaKeys(saveData.meta.defeated);
  fusedSpecies=normMetaKeys(saveData.meta.fused);
  storyLog=saveData.meta.storyLog.slice();
  var selProg=progressForMode(selectedModeKey());
  if(selProg)applyProgress(selProg);
  applyTrueClearedTitle();
  refreshTitleSaveUI();
}
function deleteSaveData(){
  /* stop every writer first: a run in progress would otherwise
     re-save itself (pagehide, interval, pending autosave) while
     the reset back to the title runs, quietly resurrecting the
     deleted progress/dex/unlocks */
  saveDeleted=true;runActive=false;
  if(autosaveTimer){
    if(window.cancelIdleCallback)cancelIdleCallback(autosaveTimer);
    clearTimeout(autosaveTimer);autosaveTimer=null;
  }
  /* settings are not save data: persist the full current set
     (language, volumes, screen, controls, keybinds, stick/dock
     layout) under its own key first, then erase only the save
     key. If a save exists but the settings cannot be kept, abort
     rather than delete the player's setup along with the save. */
  var hadSave=false;
  try{hadSave=window.localStorage.getItem(SAVE_KEY)!==null}catch(e){}
  if(hadSave&&!writeSettingsStore()){
    saveDeleted=false;
    return false;
  }
  writeSettingsStore();
  try{window.localStorage.removeItem(SAVE_KEY)}catch(e){}
  var remaining=null;
  try{remaining=window.localStorage.getItem(SAVE_KEY)}catch(e){}
  if(remaining!==null){
    /* deletion did not take: let saving resume and tell the player.
       (Storage that cannot even be read holds no save to delete;
       the reset still clears the in-memory state.) */
    saveDeleted=false;
    return false;
  }
  saveData=null;
  return true;
}
/* After a confirmed deletion, end the run and rebuild the
   fresh-boot game state in place — title (no language select:
   the kept language stays chosen), no continue, no
   dex/records/unlocks/clear marks — while SETTINGS, KEYBINDS and
   langChosen are deliberately left untouched. This deliberately
   does not rely on location.reload(): inside a sandboxed in-app
   webview the reload can be refused, which left the player still
   in the run with the save already gone. Every in-memory copy of
   the deleted data is reset before saving is re-enabled, so no
   autosave (interval, pagehide, visibility, fresh start) can
   resurrect the old progress; the first save write after this
   point stores only fresh state, and the settings store is
   rewritten as-is so the kept setup survives a reload. */
function resetToInitialState(){
  clearInputs();clearRecruitQueue();
  runActive=false;saveData=null;
  trueEndCleared=false;
  slimeModeUnlocked=false;slimeModeSelected=false;slimeMode=false;
  slimeNormalCleared=false;titlePetCount=0;
  strongestSelected=false;strongestMode=false;strongestCleared=false;
  strongestAbilities=STRONGEST_DEFAULT.slice();
  hardSelected=false;hardMode=false;
  clearRecords=emptyClearRecords();
  endingsSeen={surface:false,escape:false,trueEnd:false,bad1:false,bad2:false};
  discoveredCombos={};
  tutorialSeen=false;tutorialStep=0;
  docsRead={};dexSeen={};ownedSpecies={};defeatedSpecies={};
  fusedSpecies={};storyLog=[];storyState=null;logReturn=null;
  setSelectedMode("party");
  document.body.classList.remove("slime-mode");
  playTime=0;scareDone={};
  gameCleared=false;floor1Clear=false;floor2Clear=false;
  hiddenClear=false;vaccineUsed=false;slimeRestored=false;
  bossIntroSeen={};objectiveOverride=null;leavePhase="";
  if(typeof DEX!=="undefined")
    DEX["アオスライム"].desc=SLIME_DEX_NORMAL;
  resetParty();
  resetWorldForStage(0);setStage(0,false);placeAtCheckpoint();
  updateVaccineVisibility();
  camera.position.set(player.x,1.62,player.z);
  camera.rotation.set(0,player.yaw,0);
  settingsReturn=null;listeningAction=null;settingsTab="controls";
  state="title";
  ["pauseScreen","overScreen","partyScreen","swapScreen",
   "tutorialScreen","storyScreen","logScreen","settingsScreen",
   "warnScreen","recruitScreen","deleteSaveScreen",
   "freshConfirmScreen","strongestScreen","leaveScreen"]
    .forEach(function(id){var el=$(id);if(el)el.classList.add("hidden")});
  var led=$("layoutEditScreen");
  if(led)led.classList.remove("open");
  $("leaveScreen").classList.remove("show");
  $("hud").classList.add("hidden");
  $("touchUI").classList.add("hidden");
  $("danger").style.opacity=0;
  $("hideOverlay").style.opacity=0;
  $("whiteout").style.opacity=0;
  var toastEl=$("toast");if(toastEl)toastEl.style.opacity=0;
  clearTimeout(toastTimer);
  var title=$("titleScreen");
  title.classList.remove("true-cleared");
  title.classList.remove("hidden");
  var wrap=$("titleSlimeWrap");
  if(wrap){
    wrap.removeAttribute("role");wrap.removeAttribute("tabindex");
    wrap.removeAttribute("aria-label");
  }
  applySettings();applyStickSettings();applyStaticI18n();
  refreshLabelsI18n();refreshSelectedUI();refreshTitleSaveUI();
  buildLangGrid($("langGrid"),SETTINGS.lang);
  /* back to the title in the kept language — never the language
     select, which is only for a truly first boot */
  $("langScreen").classList.add("hidden");
  if(document.exitPointerLock)document.exitPointerLock();
  /* in-memory game state is fresh now: saving may resume, and
     anything it writes from here is the new initial state, never
     the old. The kept settings are rewritten to their own key so
     they also survive a reload with no save present. */
  saveDeleted=false;
  writeSettingsStore();
}
window.addEventListener("pagehide",function(){
  if(runActive)writeSave(false);
});
document.addEventListener("visibilitychange",function(){
  if(document.hidden&&runActive)writeSave(false);
});
setInterval(function(){
  if(runActive&&state==="playing")writeSave(false);
},60000);

/* flicker strength: 0..1 amplitude; frequency stays slow and the
   dips are smooth at every level, never a harsh strobe */
function flickerAmp(){
  if(fxReduced())return Math.min(0.25,flickerBase());
  return flickerBase();
}
function flickerBase(){
  return SETTINGS.flicker==="off"?0:
    SETTINGS.flicker==="normal"?0.62:
    SETTINGS.flicker==="strong"?0.9:0.32;
}
function applyFlickerSetting(){
  document.body.classList.remove(
    "flicker-off","flicker-weak","flicker-normal","flicker-strong");
  document.body.classList.add("flicker-"+SETTINGS.flicker);
}
function fxReduced(){return reduced||SETTINGS.reduceFx}
function computeTouch(){
  return !!((window.matchMedia&&window.matchMedia("(pointer:coarse)").matches)||
    (navigator.maxTouchPoints||0)>0||("ontouchstart" in window)||
    window.innerWidth<820);
}
var isTouch=computeTouch();
function clamp(v,a,b){return Math.max(a,Math.min(b,v))}
function rand(a,b){return a+Math.random()*(b-a)}

/* ================= AUDIO: scary generative BGM + SFX ================= */
var AC=null,master=null,muted=false,ambGain=null,bgmGain=null,sfxGain=null,droneGain=null,droneFilter=null;
var bgmNext=0,bgmSilenceUntil=0,stringGain=null,stringOscs=[],bgmPulseT=0,chordT=0;
var droneOscs=[],fridgeHumGain=null,bgmFloor=1,blackoutUntil=0;
function initAudio(){
  if(AC){if(AC.state==="suspended")AC.resume();return}
  try{
    AC=new (window.AudioContext||window.webkitAudioContext)();
    master=AC.createGain();master.gain.value=SETTINGS.mute?0:0.9;master.connect(AC.destination);
    bgmGain=AC.createGain();
    bgmGain.gain.setValueAtTime(0.0001,AC.currentTime);
    bgmGain.gain.linearRampToValueAtTime(0.92*SETTINGS.bgmVol,
      AC.currentTime+(typeof state!=="undefined"&&state==="title"?3.2:1.4));
    bgmGain.connect(master);
    sfxGain=AC.createGain();sfxGain.gain.value=SETTINGS.sfxVol;sfxGain.connect(master);
    /* generated impulse-response reverb: the size of an empty hospital wing */
    var irLen=Math.floor(AC.sampleRate*3.4);
    var ir=AC.createBuffer(2,irLen,AC.sampleRate);
    for(var ch=0;ch<2;ch++){
      var d=ir.getChannelData(ch);
      for(var i=0;i<irLen;i++){
        var tt=i/irLen;
        d[i]=(Math.random()*2-1)*Math.pow(1-tt,2.6)*0.55;
      }
    }
    var verb=AC.createConvolver();verb.buffer=ir;
    var wet=AC.createGain();wet.gain.value=0.5;
    bgmGain.connect(verb);verb.connect(wet);wet.connect(master);
    startAmbience();startDrone();startStringPad();
    bgmNext=AC.currentTime+2.5;
    if(typeof state!=="undefined"&&state==="title"){
      /* first title notes: a far bell, then one dissonant piano tone */
      setTimeout(function(){if(state==="title")distantBell()},900);
      setTimeout(function(){if(state==="title")pianoNote(116.54,0.05,0)},2600);
    }
  }catch(e){AC=null}
}
function noiseBuffer(sec){
  var b=AC.createBuffer(1,Math.ceil(AC.sampleRate*sec),AC.sampleRate),d=b.getChannelData(0);
  for(var i=0;i<d.length;i++)d[i]=Math.random()*2-1;
  return b;
}
function startAmbience(){
  var src=AC.createBufferSource();src.buffer=noiseBuffer(4);src.loop=true;
  var f=AC.createBiquadFilter();f.type="lowpass";f.frequency.value=200;
  var g=AC.createGain();g.gain.value=0.03;ambGain=g;
  var lfo=AC.createOscillator();lfo.frequency.value=0.06;
  var lg=AC.createGain();lg.gain.value=80;lfo.connect(lg);lg.connect(f.frequency);
  src.connect(f);f.connect(g);g.connect(bgmGain);src.start();lfo.start();
  var hum=AC.createOscillator();hum.type="sine";hum.frequency.value=50;
  var hg=AC.createGain();hg.gain.value=0.005;hum.connect(hg);hg.connect(bgmGain);hum.start();
  /* morgue fridge compressor: deep hum, only audible underground */
  var fh=AC.createOscillator();fh.type="triangle";fh.frequency.value=58;
  var fh2=AC.createOscillator();fh2.type="sine";fh2.frequency.value=116.5;
  fridgeHumGain=AC.createGain();fridgeHumGain.gain.value=0;
  var ff=AC.createBiquadFilter();ff.type="lowpass";ff.frequency.value=240;
  fh.connect(ff);fh2.connect(ff);ff.connect(fridgeHumGain);
  fridgeHumGain.connect(bgmGain);fh.start();fh2.start();
}
function startDrone(){
  // beating low drone: two detuned sines + sub, slow swell
  droneFilter=AC.createBiquadFilter();droneFilter.type="lowpass";droneFilter.frequency.value=170;
  droneGain=AC.createGain();droneGain.gain.value=0.045;
  droneFilter.connect(droneGain);droneGain.connect(bgmGain);
  [49,51.9,98.5].forEach(function(fr,i){
    var o=AC.createOscillator();droneOscs.push(o);o.type=i===2?"triangle":"sine";o.frequency.value=fr;
    var g=AC.createGain();g.gain.value=i===2?0.25:0.6;
    o.connect(g);g.connect(droneFilter);o.start();
  });
  var lfo=AC.createOscillator();lfo.frequency.value=0.045;
  var lg=AC.createGain();lg.gain.value=55;lfo.connect(lg);lg.connect(droneFilter.frequency);lfo.start();
}
function startStringPad(){
  var f=AC.createBiquadFilter();f.type="lowpass";f.frequency.value=520;f.Q.value=0.6;
  stringGain=AC.createGain();stringGain.gain.value=0.005;
  f.connect(stringGain);stringGain.connect(bgmGain);
  [110,116.54,164.81].forEach(function(fr){
    var o=AC.createOscillator();o.type="sawtooth";o.frequency.value=fr;
    o.detune.value=rand(-7,7);
    var g=AC.createGain();g.gain.value=0.33;
    o.connect(g);g.connect(f);o.start();
    stringOscs.push(o);
  });
  var lfo=AC.createOscillator();lfo.frequency.value=0.07;
  var lg=AC.createGain();lg.gain.value=190;
  lfo.connect(lg);lg.connect(f.frequency);lfo.start();
}
var CHORDS=[[110,116.54,164.81],[98,103.83,146.83],[87.31,92.5,130.81],
            [110,130.81,155.56],[82.41,87.31,123.47]];
function shiftChord(){
  if(!AC||!stringOscs.length)return;
  var chord=CHORDS[(Math.random()*CHORDS.length)|0],now=AC.currentTime;
  stringOscs.forEach(function(o,i){
    o.frequency.cancelScheduledValues(now);
    o.frequency.setTargetAtTime(chord[i],now,2.4);
  });
}
function tone(freq,dur,type,vol,slideTo,delay,dest){
  if(!AC)return;var t=AC.currentTime+(delay||0);
  var o=AC.createOscillator(),g=AC.createGain();
  o.type=type||"sine";o.frequency.setValueAtTime(freq,t);
  if(slideTo)o.frequency.exponentialRampToValueAtTime(Math.max(20,slideTo),t+dur);
  g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(vol||0.1,t+0.015);
  g.gain.exponentialRampToValueAtTime(0.0001,t+dur);
  o.connect(g);g.connect(dest||sfxGain||master);o.start(t);o.stop(t+dur+0.05);
}
function noiseHit(dur,freq,vol,type,delay,dest){
  if(!AC)return;var t=AC.currentTime+(delay||0);
  var s=AC.createBufferSource();s.buffer=noiseBuffer(Math.max(0.1,dur));
  var f=AC.createBiquadFilter();f.type=type||"lowpass";f.frequency.value=freq;
  if(type==="bandpass")f.Q.value=6;
  var g=AC.createGain();g.gain.setValueAtTime(vol,t);
  g.gain.exponentialRampToValueAtTime(0.0001,t+dur);
  s.connect(f);f.connect(g);g.connect(dest||sfxGain||master);s.start(t);s.stop(t+dur+0.05);
}
/* dissonant piano fragment */
function pianoNote(freq,vol,delay){
  if(!AC)return;var t=AC.currentTime+(delay||0);
  [1,2.001,3.01].forEach(function(mul,i){
    var o=AC.createOscillator(),g=AC.createGain();
    o.type=i===0?"triangle":"sine";o.frequency.value=freq*mul;
    o.detune.value=rand(-6,6);
    var v=vol/(i*2.2+1);
    g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(v,t+0.008);
    g.gain.exponentialRampToValueAtTime(0.0001,t+2.6-i*0.5);
    o.connect(g);g.connect(bgmGain);o.start(t);o.stop(t+2.8);
  });
  noiseHit(0.05,3200,vol*0.25,"highpass",delay,bgmGain);
}
function distantBell(){
  var base=[73.4,82.4,65.4][(Math.random()*3)|0];
  [1,2.02,2.74,3.76,5.4].forEach(function(mul,i){
    tone(base*mul,6.5-i*0.9,"sine",0.042/(i*0.9+1),null,i*0.012,bgmGain);
  });
}
function metalScrape(){
  if(!AC)return;var t=AC.currentTime;
  var src=AC.createBufferSource();src.buffer=noiseBuffer(1.8);
  var f=AC.createBiquadFilter();f.type="bandpass";f.Q.value=14;
  f.frequency.setValueAtTime(rand(2400,3400),t);
  f.frequency.exponentialRampToValueAtTime(rand(500,800),t+1.5);
  var g=AC.createGain();
  g.gain.setValueAtTime(0,t);
  g.gain.linearRampToValueAtTime(0.03,t+0.35);
  g.gain.linearRampToValueAtTime(0.0001,t+1.7);
  src.connect(f);f.connect(g);g.connect(bgmGain);src.start(t);src.stop(t+1.9);
  tone(rand(1100,1600),1.3,"sine",0.011,rand(420,620),0.08,bgmGain);
}
function reverseSwell(){
  /* reversed-sounding inhale: noise + rising tone that cuts off abruptly */
  if(!AC)return;var t=AC.currentTime,dur=rand(1.6,2.4);
  var src=AC.createBufferSource();src.buffer=noiseBuffer(dur+0.2);
  var f=AC.createBiquadFilter();f.type="bandpass";f.Q.value=2.2;
  f.frequency.setValueAtTime(300,t);
  f.frequency.exponentialRampToValueAtTime(1900,t+dur);
  var g=AC.createGain();
  g.gain.setValueAtTime(0.0001,t);
  g.gain.exponentialRampToValueAtTime(0.045,t+dur);
  g.gain.linearRampToValueAtTime(0.0001,t+dur+0.03);
  src.connect(f);f.connect(g);g.connect(bgmGain);src.start(t);src.stop(t+dur+0.1);
  var o=AC.createOscillator(),og=AC.createGain();
  o.type="sine";
  var base=[220,233.08,196][(Math.random()*3)|0];
  o.frequency.setValueAtTime(base/2,t);
  o.frequency.exponentialRampToValueAtTime(base,t+dur);
  og.gain.setValueAtTime(0.0001,t);
  og.gain.exponentialRampToValueAtTime(0.028,t+dur);
  og.gain.linearRampToValueAtTime(0.0001,t+dur+0.03);
  o.connect(og);og.connect(bgmGain);o.start(t);o.stop(t+dur+0.1);
}
function waterDrip(){
  var n=1+((Math.random()*3)|0);
  for(var i=0;i<n;i++)
    tone(rand(900,1300),0.22,"sine",0.02,rand(380,520),i*rand(0.5,0.9),bgmGain);
}
function farThud(){
  noiseHit(0.5,120,0.07,"lowpass",0,bgmGain);
  tone(48,0.9,"sine",0.05,34,0,bgmGain);
  noiseHit(0.25,900,0.012,"bandpass",0.06,bgmGain);
}
function windGust(){
  if(!AC)return;var t=AC.currentTime;
  var src=AC.createBufferSource();src.buffer=noiseBuffer(4.5);
  var f=AC.createBiquadFilter();f.type="bandpass";f.Q.value=1.4;
  f.frequency.setValueAtTime(240,t);
  f.frequency.linearRampToValueAtTime(rand(480,700),t+2);
  f.frequency.linearRampToValueAtTime(220,t+4.2);
  var g=AC.createGain();
  g.gain.setValueAtTime(0,t);
  g.gain.linearRampToValueAtTime(0.035,t+2);
  g.gain.linearRampToValueAtTime(0.0001,t+4.3);
  src.connect(f);f.connect(g);g.connect(bgmGain);src.start(t);src.stop(t+4.5);
}
function stringSwell(){
  // detuned string cluster swelling in and out
  var base=[110,116.54,130.81][(Math.random()*3)|0];
  [0,1,6,13].forEach(function(semi){
    if(!AC)return;var t=AC.currentTime;
    var o=AC.createOscillator(),g=AC.createGain(),f=AC.createBiquadFilter();
    o.type="sawtooth";o.frequency.value=base*Math.pow(2,semi/12);o.detune.value=rand(-9,9);
    f.type="lowpass";f.frequency.value=620;
    g.gain.setValueAtTime(0,t);
    g.gain.linearRampToValueAtTime(0.011,t+1.8);
    g.gain.linearRampToValueAtTime(0.0001,t+4.2);
    o.connect(f);f.connect(g);g.connect(bgmGain);o.start(t);o.stop(t+4.4);
  });
}
function ecgBlip(flat){
  if(!AC)return;var t=AC.currentTime;
  var o=AC.createOscillator(),g=AC.createGain(),f=AC.createBiquadFilter();
  o.type="sine";o.frequency.value=flat?784:880;
  f.type="bandpass";f.frequency.value=flat?784:880;f.Q.value=9;
  g.gain.setValueAtTime(0,t);
  g.gain.linearRampToValueAtTime(flat?0.028:0.02,t+0.012);
  g.gain.exponentialRampToValueAtTime(0.0001,t+(flat?1.6:0.5));
  o.connect(f);f.connect(g);g.connect(bgmGain);o.start(t);o.stop(t+1.8);
}
function metalTick(vol){
  if(!AC)return;
  [rand(2100,2900),rand(3300,4200)].forEach(function(fr,i){
    tone(fr,0.7-i*0.25,"sine",(vol||0.014)/(i+1),fr*0.82,i*0.015,bgmGain)});
  noiseHit(0.06,5200,0.008,"highpass",0,bgmGain);
}
function whisperVoice(){
  if(!AC)return;var t=AC.currentTime,dur=rand(1.4,2.2);
  var src=AC.createBufferSource();src.buffer=noiseBuffer(dur+0.2);
  var f=AC.createBiquadFilter();f.type="bandpass";f.Q.value=7;
  f.frequency.setValueAtTime(rand(900,1300),t);
  for(var i=1;i<=4;i++)
    f.frequency.linearRampToValueAtTime(rand(700,1900),t+dur*i/4);
  var g=AC.createGain();
  g.gain.setValueAtTime(0.0001,t);
  g.gain.exponentialRampToValueAtTime(0.02,t+dur*0.4);
  g.gain.exponentialRampToValueAtTime(0.0001,t+dur);
  src.connect(f);f.connect(g);g.connect(bgmGain);src.start(t);src.stop(t+dur+0.1);
}
function farCry(){
  if(!AC)return;
  var base=rand(620,760);
  tone(base,2.4,"sine",0.016,base*0.72,0,bgmGain);
  tone(base*1.5,2.0,"sine",0.006,base*1.08,0.05,bgmGain);
  tone(base*0.94,1.8,"sine",0.011,base*0.66,rand(1.2,1.8),bgmGain);
}
function clockTick(vol){
  noiseHit(0.035,2600,vol||0.02,"bandpass",0,bgmGain);
  tone(1900,0.06,"sine",0.006,null,0,bgmGain);
}
function currentFloor(){
  if(typeof player==="undefined"||!player)return 1;
  if(player.z>36)return 4;
  if(player.x>=52)return 3;
  if(player.x>=28)return 2;
  return 1;
}
var titleFlickerPhase=-1;
var bgmThrottleT=0;
function updateBGM(danger){
  if(!AC||state==="tutorial")return;
  var nowMs=performance.now();
  if(nowMs-bgmThrottleT<80)return;
  bgmThrottleT=nowMs;
  var titleMode=state==="title";
  if(titleMode)danger=0.16;
  var fl=titleMode?1:currentFloor();bgmFloor=fl;
  var now=AC.currentTime;
  if(titleMode){
    /* sync faint electrical buzz / metal ticks to the title light flicker
       (CSS cycle is 7s, dips near 0.56s / 3.0s / 5.0s) */
    var phase=(typeof elapsed!=="undefined"?elapsed:0)%7;
    [0.56,3.01,5.04].forEach(function(mark){
      if(titleFlickerPhase<mark&&phase>=mark&&Math.random()<0.55){
        noiseHit(0.09,4200,0.012,"highpass",0,bgmGain);
        tone(120,0.09,"square",0.006,null,0,bgmGain);
        if(Math.random()<0.3)waterDrip();
      }
    });
    titleFlickerPhase=phase;
  }
  /* continuous layers: each floor has its own texture, danger adds weight.
     病棟=低ドローン+ずれた弦 / 手術=冷たく薄い金属質 / 院長室=重く暗い /
     地下=深い低音+冷蔵庫の唸り */
  var PROF=[null,
    {drone:0.04, filt:160,str:0.0045,amb:0.026,fridge:0,    pitch:1.0},
    {drone:0.03, filt:280,str:0.0028,amb:0.018,fridge:0,    pitch:1.06},
    {drone:0.052,filt:125,str:0.006, amb:0.016,fridge:0,    pitch:0.94},
    {drone:0.078,filt:92, str:0.0018,amb:0.03, fridge:0.034,pitch:0.82}][fl];
  var bossOn=(typeof boss!=="undefined"&&boss.active&&!boss.intro);
  if(droneGain){
    droneGain.gain.setTargetAtTime(PROF.drone+danger*0.085+(bossOn?0.03:0),now,0.7);
    droneFilter.frequency.setTargetAtTime(PROF.filt+danger*300,now,0.7);
  }
  droneOscs.forEach(function(o,i){
    var base=[49,51.9,98.5][i]||49;
    o.frequency.setTargetAtTime(base*PROF.pitch*(bossOn?0.94:1),now,1.6);
  });
  if(stringGain)
    stringGain.gain.setTargetAtTime(PROF.str+danger*0.02+(bossOn?0.012:0),now,1.1);
  if(ambGain)
    ambGain.gain.setTargetAtTime(PROF.amb+danger*0.02,now,1.2);
  if(fridgeHumGain)
    fridgeHumGain.gain.setTargetAtTime(PROF.fridge,now,1.4);
  chordT-=1/60;
  if(chordT<=0){chordT=rand(14,24);shiftChord()}
  /* chase pulse: deep heartbeat thump under everything */
  bgmPulseT-=1/60;
  if(danger>0.5&&bgmPulseT<=0){
    bgmPulseT=0.95-danger*0.3;
    tone(46,0.34,"sine",0.10+danger*0.08,32,0,bgmGain);
    tone(41,0.3,"sine",0.06+danger*0.05,30,0.22,bgmGain);
  }
  if(!titleMode&&typeof boss!=="undefined"&&boss.active&&Math.random()<0.012)distantBell();
  if(now<blackoutUntil){bgmNext=Math.max(bgmNext,now+0.8);return}
  if(now<bgmNext)return;
  var roll=Math.random();
  if(roll<(titleMode?0.14:0.09)&&danger<0.35){
    /* sudden silence — everything cuts, then creeps back */
    bgmGain.gain.cancelScheduledValues(now);
    bgmGain.gain.setValueAtTime(bgmGain.gain.value,now);
    bgmGain.gain.linearRampToValueAtTime(0.0001,now+0.3);
    bgmGain.gain.setValueAtTime(0.0001,now+rand(2.2,3.4));
    bgmGain.gain.linearRampToValueAtTime(0.92*SETTINGS.bgmVol,now+5.2);
    bgmNext=now+rand(6,9);
    setTimeout(function(){if(state==="playing")SFX.heart(0.12)},1300);
    return;
  }
  var busy=titleMode?1.5:(danger>0.4?0.55:1);
  if(fl===2&&!titleMode){
    /* 手術室: 冷たい金属、心電図の電子音が不規則に混ざる */
    if(roll<0.3){metalTick(0.016);if(Math.random()<0.4)metalTick(0.01);
      bgmNext=now+rand(3,6.5)*busy}
    else if(roll<0.52){ecgBlip(false);
      if(Math.random()<0.35)setTimeout(function(){ecgBlip(false)},rand(500,1100));
      bgmNext=now+rand(3.5,7)*busy}
    else if(roll<0.66){metalScrape();bgmNext=now+rand(5,9)}
    else if(roll<0.8){pianoNote([220,233.08,311.1,466.16][(Math.random()*4)|0],0.04,0);
      bgmNext=now+rand(4,8)*busy}
    else if(roll<0.9){stringSwell();bgmNext=now+rand(5,9)*busy}
    else{reverseSwell();bgmNext=now+rand(5,9)*busy}
    return;
  }
  if(fl===3&&!titleMode){
    /* 院長室: 重い低音ピアノと時計 */
    if(roll<0.46){
      var low=[55,58.27,65.41,73.42,82.41,87.31];
      var ln=low[(Math.random()*low.length)|0];
      pianoNote(ln,0.085,0);
      if(Math.random()<0.45)pianoNote(ln*2,0.045,rand(0.4,1.2));
      if(Math.random()<0.25)pianoNote(ln*Math.pow(2,6/12),0.04,rand(1,1.9));
      bgmNext=now+rand(4,8)*busy;
    }
    else if(roll<0.62){stringSwell();bgmNext=now+rand(5,9)*busy}
    else if(roll<0.76){distantBell();bgmNext=now+rand(7,12)}
    else if(roll<0.88){reverseSwell();bgmNext=now+rand(5,9)*busy}
    else{farThud();bgmNext=now+rand(6,11)}
    return;
  }
  if(fl===4&&!titleMode){
    /* 霊安室: 深い低音、遠い鐘、囁き */
    if(roll<0.3){distantBell();bgmNext=now+rand(6,11)}
    else if(roll<0.52){whisperVoice();bgmNext=now+rand(4.5,8.5)*busy}
    else if(roll<0.68){pianoNote([49,55,58.27,65.41][(Math.random()*4)|0],0.07,0);
      bgmNext=now+rand(5,9)*busy}
    else if(roll<0.82){farCry();bgmNext=now+rand(7,12)}
    else if(roll<0.92){reverseSwell();bgmNext=now+rand(5,9)*busy}
    else{farThud();bgmNext=now+rand(5,10)}
    return;
  }
  if(roll<0.42){
    /* sparse dissonant piano: single notes, minor 2nds, tritones */
    var scale=[110,116.54,130.81,146.83,155.56,164.81,196,220,233.08];
    var n=scale[(Math.random()*scale.length)|0];
    pianoNote(n,0.062,0);
    if(Math.random()<0.5)pianoNote(n*Math.pow(2,1/12),0.036,rand(0.3,1.1));
    if(Math.random()<0.28)pianoNote(n*Math.pow(2,6/12),0.03,rand(0.9,1.8));
    if(Math.random()<0.35)pianoNote(n/2,0.055,rand(0.7,1.5));
    if(Math.random()<0.18)pianoNote(n*4,0.016,rand(1.4,2.4));
    bgmNext=now+rand(3.6,7.5)*busy;
  }else if(roll<0.54){distantBell();bgmNext=now+rand(7,12)}
  else if(roll<0.66){stringSwell();bgmNext=now+rand(5,9)*busy}
  else if(roll<0.75){reverseSwell();bgmNext=now+rand(5,9)*busy}
  else if(roll<0.83){metalScrape();bgmNext=now+rand(4.5,8.5)}
  else if(roll<0.89){waterDrip();bgmNext=now+rand(4,8)}
  else if(roll<0.95){windGust();bgmNext=now+rand(6,10)}
  else{farThud();bgmNext=now+rand(6,11)}
}
var SFX={
  step:function(run){noiseHit(0.09,run?520:380,run?0.09:0.055)},
  pickup:function(){tone(880,0.16,"sine",0.11);tone(1318,0.28,"sine",0.09,null,0.09)},
  beep:function(){tone(1560,0.1,"square",0.04);tone(1560,0.14,"square",0.04,null,0.16)},
  clunk:function(){noiseHit(0.25,180,0.26);tone(72,0.4,"sine",0.2,44)},
  door:function(){noiseHit(0.7,300,0.09,"bandpass");tone(120,0.6,"sawtooth",0.028,80)},
  sting:function(){tone(392,1.1,"triangle",0.1,370);tone(415,1.1,"triangle",0.08,392);noiseHit(0.8,2400,0.03,"highpass")},
  moan:function(){tone(196,1.6,"sine",0.05,147);tone(98,1.6,"sine",0.038,73,0.1)},
  heart:function(v){tone(58,0.16,"sine",v,40);tone(52,0.14,"sine",v*0.7,38,0.18)},
  caught:function(){tone(220,0.9,"sawtooth",0.1,55);noiseHit(0.5,900,0.12)},
  locker:function(){noiseHit(0.18,700,0.11,"bandpass");tone(180,0.2,"square",0.028,120)},
  dawn:function(){[523,659,784,1046].forEach(function(f,i){tone(f,1.8,"sine",0.07,null,i*0.22)})},
  creak:function(){tone(300+Math.random()*200,0.5,"sawtooth",0.016,180)},
  deploy:function(){tone(520,0.14,"sine",0.09,780);noiseHit(0.16,900,0.05,"bandpass")},
  recall:function(){tone(780,0.14,"sine",0.08,460)},
  lunge:function(){noiseHit(0.28,1400,0.09,"bandpass");tone(300,0.22,"sawtooth",0.035,90)},
  slash:function(n){noiseHit(0.13,4200,0.15,"highpass");
    tone(1500+(n||0)*260,0.14,"sawtooth",0.045,320);
    noiseHit(0.1,900,0.08,"bandpass",0.02)},
  teleport:function(){noiseHit(0.3,500,0.1,"bandpass");
    tone(220,0.32,"sine",0.07,880);tone(110,0.32,"triangle",0.05,440,0.03)},
  banish:function(){tone(660,0.9,"sine",0.09,110);noiseHit(0.7,2600,0.04,"highpass");
    tone(990,0.7,"triangle",0.05,220,0.05)},
  roar:function(){tone(98,1.5,"sawtooth",0.16,49);tone(104,1.5,"sawtooth",0.12,52);
    tone(196,1.2,"triangle",0.08,73,0.05);noiseHit(1.1,500,0.1,"bandpass",0.03)},
  bell:function(){[196,294,392].forEach(function(f,i){
    tone(f,2.6,"sine",0.07/(i+1),null,i*0.02,bgmGain)})}
};

/* autoplay policy: title BGM starts on the first user gesture */
["pointerdown","keydown"].forEach(function(ev){
  window.addEventListener(ev,function(){initAudio()},{passive:true});
});
function resumeAudio(){if(AC&&AC.state==="suspended")AC.resume()}

/* ================= SCENE ================= */
/* MSAA on everywhere: jagged silhouettes were the worst of the
   "ガビガビ" look on phones. Heat is guarded by the pixel budget
   below plus dynamic resolution shedding, not by dropping AA. */
var renderer;
try{
  renderer=new THREE.WebGLRenderer({antialias:true,
    powerPreference:isTouch?"low-power":"high-performance"});
}catch(e){
  /* no WebGL context (old browser, GPU blocklist, memory pressure):
     say so on the boot loader instead of dying on a black title */
  if(window.__onryoBootFail)
    window.__onryoBootFail("この端末では3D表示を開始できませんでした。");
  throw e;
}
renderer.domElement.addEventListener("webglcontextlost",function(e){
  e.preventDefault();
  if(window.__onryoBootFail)
    window.__onryoBootFail("3D表示が止まってしまいました。");
});
function viewSize(){
  var g=$("game");
  return{w:Math.max(280,g.clientWidth||window.innerWidth),
         h:Math.max(280,g.clientHeight||window.innerHeight)};
}
/* bound the drawing buffer by total pixels (not just width) so a
   390x844 / 466x678 / 626x890 phone stays sharp without cooking the
   GPU; low quality roughly halves the budget */
var dynScale=1,perfTier=0;
/* load-shedding state (see animate): one-way steps down only, armed
   a few seconds after a run starts, never stepped back up mid-play —
   resizing the drawing buffer or toggling the flashlight shadow
   back on is itself a visible hitch (buffer realloc / shader
   recompile), so an up-down cycle freezes worse than staying put */
var shedArmT=0,shedStrikes=0,intervalEmaMs=16.7,lastStepT=0;
function applyPixelRatio(){
  var v=viewSize();
  var budget=(SETTINGS.quality==="high"?(isTouch?1.0:3.4):
    SETTINGS.quality==="mid"?(isTouch?0.85:2.6):(isTouch?0.8:1.9))*1e6;
  var cap=SETTINGS.quality==="high"?(isTouch?1.8:2):
    SETTINGS.quality==="mid"?(isTouch?1.5:1.75):(isTouch?1.25:1.5);
  var ratio=Math.min(window.devicePixelRatio||1,cap,
    Math.sqrt(budget/Math.max(1,v.w*v.h)));
  ratio=Math.max(0.55,ratio*dynScale);
  /* setPixelRatio reallocates the drawing buffer even when the
     value barely moved; mobile visualViewport resize events fire
     in bursts, so only touch the buffer on a real change */
  if(Math.abs(renderer.getPixelRatio()-ratio)>0.004)
    renderer.setPixelRatio(ratio);
}
function applyViewport(settled){
  var v=viewSize(),aspect=v.w/v.h;
  /* keep a usable horizontal field of view in portrait (a fixed
     72deg vertical FOV is a 37deg tunnel at 390x844) without fisheye */
  var vfov=2*Math.atan(Math.tan(39*Math.PI/180)/aspect)*180/Math.PI;
  camera.fov=clamp(vfov,68,88);
  camera.aspect=aspect;camera.updateProjectionMatrix();
  /* During rotation the browser fires a burst of resizes with
     intermediate sizes; reallocating the drawing buffer for each
     one is the visible hitch. The canvas fills the screen via
     CSS, so only the settled size (see scheduleViewport) touches
     the buffer — camera and HUD anchors update every frame. */
  if(settled){
    applyPixelRatio();
    if(applyViewport._w!==v.w||applyViewport._h!==v.h){
      applyViewport._w=v.w;applyViewport._h=v.h;
      renderer.setSize(v.w,v.h);
    }
  }
  document.body.classList.toggle("duo-open-portrait",
    isTouch&&v.w>=600&&v.w<=660&&v.h>=760&&v.h<=940);
  /* landscape is the intended layout: portrait shows the rotate
     guidance first, and its button lets the player continue in
     portrait anyway. Rotating back to landscape returns to the
     normal display and resets that choice. */
  var notice=isTouch&&v.h>v.w;
  if(notice!==document.body.classList.contains("portrait-notice")){
    document.body.classList.toggle("portrait-notice",notice);
    if(!notice)document.body.classList.remove("portrait-proceed");
    if(typeof clearInputs==="function"&&typeof stickState!=="undefined"&&stickState)clearInputs();
    if(typeof clock!=="undefined")clock.getDelta();
  }
  if(settled&&typeof refreshSelectedUI==="function"&&typeof party!=="undefined")
    refreshSelectedUI();
}
window.__onryoApplyViewport=function(){
  if(typeof camera!=="undefined"&&camera)applyViewport(true);
};
applyPixelRatio();
renderer.setSize(viewSize().w,viewSize().h);
renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;
renderer.shadowMap.autoUpdate=false;renderer.shadowMap.needsUpdate=true;
renderer.outputColorSpace=THREE.SRGBColorSpace;
renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.08;
$("game").appendChild(renderer.domElement);

var scene=new THREE.Scene();
scene.background=new THREE.Color(0x03050a);
scene.fog=new THREE.FogExp2(0x05090c,0.037);
var camera=new THREE.PerspectiveCamera(72,viewSize().w/viewSize().h,0.08,90);
camera.rotation.order="YXZ";
applyViewport(true);

/* ---- procedural textures (higher res, grime, cracks, speckle) ---- */
function canvasTex(w,h,draw,rx,ry){
  /* supersample the procedural art 2x: same drawing code and layout,
     but edges, stains and sign text stay crisp up close instead of
     dissolving into blocks. Mipmaps keep distant sampling cheap. */
  var S=w>=192?2:1;
  var c=document.createElement("canvas");c.width=w*S;c.height=h*S;
  var ctx=c.getContext("2d");ctx.scale(S,S);
  draw(ctx,w,h);
  var t=new THREE.CanvasTexture(c);
  t.wrapS=t.wrapT=THREE.RepeatWrapping;t.repeat.set(rx||1,ry||1);
  t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=8;
  return t;
}
function grime(ctx,w,h,n,alpha){
  for(var i=0;i<n;i++){
    ctx.fillStyle="rgba("+(30+Math.random()*30|0)+","+(38+Math.random()*26|0)+",32,"+(Math.random()*alpha)+")";
    var r=4+Math.random()*46;
    ctx.beginPath();ctx.ellipse(Math.random()*w,Math.random()*h,r,r*rand(0.35,0.8),Math.random()*3,0,7);ctx.fill();
  }
}
function speckle(ctx,w,h,n,light){
  for(var i=0;i<n;i++){
    ctx.fillStyle=light?"rgba(230,235,225,"+Math.random()*0.13+")":"rgba(10,12,10,"+Math.random()*0.22+")";
    ctx.fillRect(Math.random()*w,Math.random()*h,1.6,1.6);
  }
}
function cracks(ctx,w,h,n){
  ctx.strokeStyle="rgba(28,32,28,.5)";ctx.lineWidth=1.2;
  for(var i=0;i<n;i++){
    var x=Math.random()*w,y=Math.random()*h;ctx.beginPath();ctx.moveTo(x,y);
    for(var j=0;j<6;j++){x+=rand(-26,26);y+=rand(4,30);ctx.lineTo(x,y)}
    ctx.stroke();
  }
}
var wallTex=canvasTex(512,512,function(c,w,h){
  var grad=c.createLinearGradient(0,0,0,h);
  grad.addColorStop(0,"#7e8b7f");grad.addColorStop(0.6,"#75826f");grad.addColorStop(1,"#5d6b5c");
  c.fillStyle=grad;c.fillRect(0,0,w,h);
  c.fillStyle="#66755f";c.fillRect(0,h*0.62,w,h*0.38);       // wainscot zone
  c.fillStyle="#4c5a4e";c.fillRect(0,h*0.605,w,7);
  c.fillStyle="rgba(255,255,255,.10)";c.fillRect(0,h*0.62,w,3);
  c.strokeStyle="rgba(42,52,44,.4)";c.lineWidth=2;
  for(var x=0;x<=w;x+=128){c.beginPath();c.moveTo(x,0);c.lineTo(x,h);c.stroke()}
  c.beginPath();c.moveTo(0,h*0.31);c.lineTo(w,h*0.31);c.stroke();
  // water stains running down
  for(var i=0;i<22;i++){
    var sx=Math.random()*w,sw=3+Math.random()*10,sl=60+Math.random()*300;
    var sg=c.createLinearGradient(0,0,0,sl);
    sg.addColorStop(0,"rgba(38,44,36,.34)");sg.addColorStop(1,"rgba(38,44,36,0)");
    c.fillStyle=sg;c.save();c.translate(sx,Math.random()*h*0.4);c.fillRect(-sw/2,0,sw,sl);c.restore();
  }
  grime(c,w,h,40,0.17);speckle(c,w,h,450,false);speckle(c,w,h,180,true);cracks(c,w,h,3);
},3,1);
var floorTex=canvasTex(512,512,function(c,w,h){
  c.fillStyle="#3f4442";c.fillRect(0,0,w,h);
  for(var y=0;y<4;y++)for(var x=0;x<4;x++){
    var v=rand(-7,7)|0;
    c.fillStyle="rgb("+(76+v)+","+(82+v)+","+(79+v)+")";
    c.fillRect(x*128+2,y*128+2,124,124);
    c.fillStyle="rgba(255,255,255,.05)";c.fillRect(x*128+2,y*128+2,124,10);
  }
  grime(c,w,h,36,0.2);speckle(c,w,h,800,false);speckle(c,w,h,260,true);cracks(c,w,h,2);
},15,9);
var ceilTex=canvasTex(512,512,function(c,w,h){
  c.fillStyle="#454b47";c.fillRect(0,0,w,h);
  for(var y=0;y<2;y++)for(var x=0;x<2;x++){
    c.fillStyle="rgb("+(70+rand(-5,5)|0)+","+(76+rand(-5,5)|0)+","+(72+rand(-5,5)|0)+")";
    c.fillRect(x*256+3,y*256+3,250,250);
  }
  c.strokeStyle="rgba(26,28,26,.65)";c.lineWidth=4;c.strokeRect(2,2,w-4,h-4);
  c.beginPath();c.moveTo(w/2,0);c.lineTo(w/2,h);c.moveTo(0,h/2);c.lineTo(w,h/2);c.stroke();
  // brown water rings
  for(var i=0;i<5;i++){
    c.strokeStyle="rgba(96,72,44,.4)";c.lineWidth=rand(3,8);
    c.beginPath();c.arc(Math.random()*w,Math.random()*h,rand(24,80),0,7);c.stroke();
  }
  grime(c,w,h,24,0.22);speckle(c,w,h,350,false);
},16,10);
var SIGNS=[];
function fitFont(c,text,base,maxW,weight){
  var size=base;
  c.font=(weight||"bold ")+size+"px 'Hiragino Kaku Gothic ProN','Yu Gothic',sans-serif";
  while(size>15&&c.measureText(text).width>maxW){
    size-=2;
    c.font=(weight||"bold ")+size+"px 'Hiragino Kaku Gothic ProN','Yu Gothic',sans-serif";
  }
  return size;
}
function signTex(text,bg,fg){
  var shown=t(text);
  return canvasTex(384,96,function(c,w,h){
    c.fillStyle=bg;c.fillRect(0,0,w,h);
    c.strokeStyle=fg;c.lineWidth=6;c.strokeRect(8,8,w-16,h-16);
    c.fillStyle=fg;fitFont(c,shown,42,w-40);
    c.textAlign="center";c.textBaseline="middle";c.fillText(shown,w/2,h/2+3);
    grime(c,w,h,14,0.22);
  });
}
function refreshSignsI18n(){
  SIGNS.forEach(function(sg){
    var old=sg.mesh.material.map;
    sg.mesh.material.map=signTex(sg.text,sg.bg,sg.fg);
    sg.mesh.material.needsUpdate=true;
    if(old)old.dispose();
  });
  if(typeof drawPoster==="function")drawPoster();
}
var posterTex=canvasTex(256,340,function(){});
function drawPoster(){
  var c=posterTex.image.getContext("2d"),w=256,h=340;
  c.setTransform(posterTex.image.width/256,0,0,posterTex.image.height/340,0,0);
  c.fillStyle="#c9c4ae";c.fillRect(0,0,w,h);
  c.fillStyle="#7a2e26";c.fillRect(0,0,w,64);
  c.fillStyle="#f0ead8";c.textAlign="center";
  fitFont(c,t("手洗い励行"),34,w-24);
  c.fillText(t("手洗い励行"),w/2,44);
  c.fillStyle="#3c4a44";c.beginPath();c.arc(w/2,150,52,0,7);c.fill();
  c.fillStyle="#c9c4ae";c.font="bold 44px sans-serif";c.fillText("✚",w/2,166);
  c.fillStyle="#4a4a42";
  fitFont(c,t("静かにしましょう"),20,w-20,"");
  c.fillText(t("静かにしましょう"),w/2,248);
  fitFont(c,t("面会時間 14:00〜"),20,w-20,"");
  c.fillText(t("面会時間 14:00〜"),w/2,284);
  grime(c,w,h,26,0.3);
  posterTex.needsUpdate=true;
}
drawPoster();
var softTex=canvasTex(64,64,function(c,w,h){
  var g=c.createRadialGradient(32,32,2,32,32,30);
  g.addColorStop(0,"rgba(255,255,255,1)");g.addColorStop(0.5,"rgba(255,255,255,.45)");
  g.addColorStop(1,"rgba(255,255,255,0)");
  c.fillStyle=g;c.fillRect(0,0,w,h);
});
softTex.wrapS=softTex.wrapT=THREE.ClampToEdgeWrapping;

/* ---- materials: standard PBR-ish ---- */
function std(color,rough,metal,extra){
  var r=rough===undefined?0.85:rough,mt=metal||0;
  // glossy/metallic surfaces get PBR; matte surfaces use cheaper Lambert
  var m=(mt>=0.25||r<=0.45)?
    new THREE.MeshStandardMaterial({color:color,roughness:r,metalness:mt}):
    new THREE.MeshLambertMaterial({color:color});
  if(extra)for(var k in extra){
    if(k==="emissive")m.emissive.setHex(extra[k]);
    else m[k]=extra[k];
  }
  return m;
}
var MAT={
  wall:new THREE.MeshLambertMaterial({map:wallTex,bumpMap:wallTex,bumpScale:0.18}),
  floor:new THREE.MeshStandardMaterial({map:floorTex,bumpMap:floorTex,bumpScale:0.1,roughness:0.3,metalness:0.04}),
  ceil:new THREE.MeshLambertMaterial({map:ceilTex,bumpMap:ceilTex,bumpScale:0.12}),
  door:std(0x5d6e63,0.62,0.18), doorDark:std(0x42504a,0.7,0.12),
  metal:std(0x9aa4a8,0.32,0.9), darkMetal:std(0x3d444a,0.45,0.75),
  bedFrame:std(0xa4adb0,0.38,0.75), mattress:std(0xbdc0b2,0.96),
  blanket:std(0x5d7268,0.98), blanket2:std(0x77675c,0.98),
  desk:std(0x705e47,0.72), paper:std(0xdcd6c0,0.95),
  locker:std(0x63786c,0.48,0.55), curtain:std(0x82968a,0.98,0,{side:THREE.DoubleSide}),
  black:std(0x0c0d0e,0.92), skin:std(0xded5c6,0.55),
  dress:std(0xd2d7ca,0.94), hair:std(0x100f0e,0.82),
  red:std(0x74221c,0.8), glass:std(0xa8ccd2,0.12,0.3,{transparent:true,opacity:0.32}),
  rail:std(0x8a7a5e,0.5,0.25), pipe:std(0x565e5a,0.55,0.6)
};

var surgWallTex=canvasTex(512,512,function(c,w,h){
  var grad=c.createLinearGradient(0,0,0,h);
  grad.addColorStop(0,"#cfe0dc");grad.addColorStop(0.62,"#b9d2cc");grad.addColorStop(1,"#8fb3aa");
  c.fillStyle=grad;c.fillRect(0,0,w,h);
  c.strokeStyle="rgba(70,110,104,.45)";c.lineWidth=2;
  for(var x=0;x<=w;x+=64){c.beginPath();c.moveTo(x,0);c.lineTo(x,h);c.stroke()}
  for(var y=0;y<=h;y+=64){c.beginPath();c.moveTo(0,y);c.lineTo(w,y);c.stroke()}
  c.fillStyle="rgba(46,90,84,.55)";c.fillRect(0,h*0.6,w,8);
  for(var i=0;i<16;i++){var sx=Math.random()*w;
    var sg=c.createLinearGradient(0,0,0,220);
    sg.addColorStop(0,"rgba(60,80,76,.28)");sg.addColorStop(1,"rgba(60,80,76,0)");
    c.fillStyle=sg;c.save();c.translate(sx,Math.random()*h*0.35);c.fillRect(-3,0,6,220);c.restore()}
  grime(c,w,h,22,0.12);speckle(c,w,h,300,false);
},3,1);
var woodWallTex=canvasTex(512,512,function(c,w,h){
  c.fillStyle="#3a2a20";c.fillRect(0,0,w,h);
  for(var x=0;x<w;x+=86){
    var v=rand(-8,8)|0;
    c.fillStyle="rgb("+(74+v)+","+(52+v)+","+(36+v)+")";
    c.fillRect(x+3,0,80,h);
    c.strokeStyle="rgba(20,12,8,.65)";c.lineWidth=3;c.strokeRect(x+10,26,66,h*0.52);
    c.strokeRect(x+10,h*0.62,66,h*0.3);
    for(var i=0;i<7;i++){c.strokeStyle="rgba(30,18,10,.35)";c.lineWidth=1.4;
      c.beginPath();var gx=x+10+Math.random()*66;c.moveTo(gx,0);
      c.bezierCurveTo(gx+4,h*0.3,gx-4,h*0.6,gx+2,h);c.stroke()}
  }
  c.fillStyle="#241812";c.fillRect(0,h*0.58,w,10);
  grime(c,w,h,18,0.16);
},3,1);
var morgueWallTex=canvasTex(512,512,function(c,w,h){
  var grad=c.createLinearGradient(0,0,0,h);
  grad.addColorStop(0,"#5d6d74");grad.addColorStop(0.6,"#4c5c63");grad.addColorStop(1,"#35434a");
  c.fillStyle=grad;c.fillRect(0,0,w,h);
  c.strokeStyle="rgba(24,34,40,.55)";c.lineWidth=2;
  for(var x=0;x<=w;x+=128){c.beginPath();c.moveTo(x,0);c.lineTo(x,h);c.stroke()}
  c.beginPath();c.moveTo(0,h*0.5);c.lineTo(w,h*0.5);c.stroke();
  for(var i=0;i<26;i++){var sx=Math.random()*w;
    var sg=c.createLinearGradient(0,0,0,300);
    sg.addColorStop(0,"rgba(200,225,235,.20)");sg.addColorStop(1,"rgba(200,225,235,0)");
    c.fillStyle=sg;c.save();c.translate(sx,Math.random()*h*0.3);c.fillRect(-4,0,8,300);c.restore()}
  grime(c,w,h,34,0.2);speckle(c,w,h,420,true);
},3,1);
var ecgTex=canvasTex(256,160,function(c,w,h){
  c.fillStyle="#06140f";c.fillRect(0,0,w,h);
  c.strokeStyle="rgba(70,220,160,.25)";c.lineWidth=1;
  for(var x=0;x<w;x+=16){c.beginPath();c.moveTo(x,0);c.lineTo(x,h);c.stroke()}
  for(var y=0;y<h;y+=16){c.beginPath();c.moveTo(0,y);c.lineTo(w,y);c.stroke()}
  c.strokeStyle="#5cff9d";c.lineWidth=3;c.shadowColor="#5cff9d";c.shadowBlur=7;
  c.beginPath();c.moveTo(0,86);
  [34,34,52,34,34,86,34,34,52,34,34,86,34].forEach(function(y,i){c.lineTo(18+i*18,y)});
  c.stroke();
  c.shadowBlur=0;c.fillStyle="#9fe8c0";c.font="bold 22px monospace";
  c.fillText("HR  62",12,30);c.fillStyle="#ff8a7a";c.fillText("SpO2 98",150,30);
});
ecgTex.wrapS=ecgTex.wrapT=THREE.ClampToEdgeWrapping;
var portraitTex=canvasTex(256,340,function(c,w,h){
  c.fillStyle="#241a14";c.fillRect(0,0,w,h);
  var g=c.createRadialGradient(w/2,130,20,w/2,150,190);
  g.addColorStop(0,"#6b543a");g.addColorStop(1,"#171008");
  c.fillStyle=g;c.fillRect(14,14,w-28,h-28);
  c.fillStyle="#0d0a08";
  c.beginPath();c.ellipse(w/2,128,42,54,0,0,7);c.fill();
  c.beginPath();c.moveTo(w/2-78,h-16);c.quadraticCurveTo(w/2,168,w/2+78,h-16);
  c.closePath();c.fill();
  c.fillStyle="rgba(232,220,200,.85)";
  c.beginPath();c.ellipse(w/2-16,122,5,7,0,0,7);c.fill();
  c.beginPath();c.ellipse(w/2+16,122,5,7,0,0,7);c.fill();
  grime(c,w,h,30,0.3);
});
portraitTex.wrapS=portraitTex.wrapT=THREE.ClampToEdgeWrapping;
MAT.surgWall=new THREE.MeshLambertMaterial({map:surgWallTex,bumpMap:surgWallTex,bumpScale:0.12});
MAT.woodWall=new THREE.MeshLambertMaterial({map:woodWallTex,bumpMap:woodWallTex,bumpScale:0.15});
MAT.morgueWall=new THREE.MeshLambertMaterial({map:morgueWallTex,bumpMap:morgueWallTex,bumpScale:0.12});
MAT.surgFloor=std(0x9fc4bc,0.22,0.08);
MAT.woodFloor=std(0x4c3423,0.45,0.05);
MAT.carpet=std(0x6e1420,0.98);
MAT.morgueFloor=std(0x5d6d74,0.24,0.18);
MAT.fridge=std(0xaebbc0,0.3,0.9);
MAT.coffin=std(0x2c1e16,0.6,0.05);
MAT.leather=std(0x3c2418,0.7);
MAT.tealSheet=std(0x3f7d74,0.95);

/* ---- collision ---- */
var colliders=[],wallBlockers=[],wallVersion=0;
function addCollider(x,z,w,d,tall){
  var c={x1:x-w/2,z1:z-d/2,x2:x+w/2,z2:z+d/2};
  colliders.push(c);if(tall)wallBlockers.push(c);return c;
}
function box(x,y,z,w,h,d,mat,opts){
  opts=opts||{};
  var m=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),mat);
  m.position.set(x,y,z);
  if(opts.ry)m.rotation.y=opts.ry;
  m.castShadow=!!opts.cast;m.receiveShadow=opts.recv!==false;
  scene.add(m);
  if(opts.collide)addCollider(x,z,opts.cw||w,opts.cd||d,opts.tall);
  return m;
}
function cyl(x,y,z,r1,r2,h,mat,opts){
  opts=opts||{};
  var m=new THREE.Mesh(new THREE.CylinderGeometry(r1,r2,h,opts.seg||28),mat);
  m.position.set(x,y,z);
  if(opts.rx)m.rotation.x=opts.rx;if(opts.rz)m.rotation.z=opts.rz;if(opts.ry)m.rotation.y=opts.ry;
  m.castShadow=!!opts.cast;m.receiveShadow=true;scene.add(m);
  if(opts.collide)addCollider(x,z,r1*2,r1*2,false);
  return m;
}
var WALL_H=3.3;
function hWall(z,x1,x2,gaps,mat){
  gaps=(gaps||[]).slice().sort(function(a,b){return a.c-b.c});
  var cur=x1;
  gaps.forEach(function(g){
    var a=g.c-g.w/2,b=g.c+g.w/2;
    if(a>cur)box((cur+a)/2,WALL_H/2,z,a-cur,WALL_H,0.3,mat||MAT.wall,{collide:true,tall:true});
    box(g.c,2.85,z,g.w,0.9,0.3,mat||MAT.wall,{});
    cur=b;
  });
  if(cur<x2)box((cur+x2)/2,WALL_H/2,z,x2-cur,WALL_H,0.3,mat||MAT.wall,{collide:true,tall:true});
}
function vWall(x,z1,z2,gaps,mat){
  gaps=(gaps||[]).slice().sort(function(a,b){return a.c-b.c});
  var cur=z1;
  gaps.forEach(function(g){
    var a=g.c-g.w/2,b=g.c+g.w/2;
    if(a>cur)box(x,WALL_H/2,(cur+a)/2,0.3,WALL_H,a-cur,mat||MAT.wall,{collide:true,tall:true});
    box(x,2.85,g.c,0.3,0.9,g.w,mat||MAT.wall,{});
    cur=b;
  });
  if(cur<z2)box(x,WALL_H/2,(cur+z2)/2,0.3,WALL_H,z2-cur,mat||MAT.wall,{collide:true,tall:true});
}
function sign(text,x,y,z,ry,bg,fg,w){
  bg=bg||"#2c3833";fg=fg||"#dfe8dd";
  var m=new THREE.Mesh(new THREE.PlaneGeometry(w||1.7,0.42),
    new THREE.MeshLambertMaterial({map:signTex(text,bg,fg),
      emissive:0x55665a,emissiveIntensity:0.5}));
  m.position.set(x,y,z);m.rotation.y=ry||0;scene.add(m);
  SIGNS.push({mesh:m,text:text,bg:bg,fg:fg});
  return m;
}
function doorPanel(x,z,ry,open,locked){
  var g=new THREE.Group();g.position.set(x,0,z);g.rotation.y=ry||0;scene.add(g);
  var p=new THREE.Mesh(new THREE.BoxGeometry(1.14,2.4,0.08),locked?MAT.doorDark:MAT.door);
  p.position.set(open?0.57:0,1.2,0);p.castShadow=true;p.receiveShadow=true;g.add(p);
  // recessed panels + kick plate for a less flat door
  [-0.55,0.45].forEach(function(dy){
    var panel=new THREE.Mesh(new THREE.BoxGeometry(0.82,0.78,0.02),MAT.doorDark);
    panel.position.set(open?0.57:0,1.2+dy,0.045);g.add(panel);
  });
  var kick=new THREE.Mesh(new THREE.BoxGeometry(1.05,0.28,0.02),MAT.metal);
  kick.position.set(open?0.57:0,0.16,0.045);g.add(kick);
  var win=new THREE.Mesh(new THREE.BoxGeometry(0.34,0.6,0.1),MAT.glass);
  win.position.set(open?0.57:0,1.86,0);g.add(win);
  var knob=new THREE.Mesh(new THREE.SphereGeometry(0.05,14,12),MAT.metal);
  knob.position.set(open?1.02:0.44,1.05,0.09);g.add(knob);
  if(open)g.rotation.y=(ry||0)+1.9;
  if(locked)addCollider(x,z,Math.abs(Math.sin(ry||0))>0.5?0.3:1.2,Math.abs(Math.sin(ry||0))>0.5?1.2:0.3,true);
  return g;
}

/* ---- building shell ---- */
(function buildShell(){
  var floor=new THREE.Mesh(new THREE.PlaneGeometry(116,32),MAT.floor);
  floor.rotation.x=-Math.PI/2;floor.position.set(30,0,0);floor.receiveShadow=true;scene.add(floor);
  var ceil=new THREE.Mesh(new THREE.PlaneGeometry(116,32),MAT.ceil);
  ceil.rotation.x=Math.PI/2;ceil.position.set(30,WALL_H,0);scene.add(ceil);
  hWall(-14,-22,22); hWall(14,-22,22);
  vWall(-22,-14,14);
  vWall(22,-14,-3); vWall(22,3,14);
  hWall(-3,22,28); hWall(3,22,28); vWall(28,-3,3,[{c:0,w:2.2}]);
  hWall(-3,-22,22,[{c:-17,w:1.2},{c:-7,w:1.2},{c:3,w:1.2},{c:15,w:1.2}]);
  hWall( 3,-22,22,[{c:-17,w:1.2},{c:-7,w:1.2},{c:3,w:1.2},{c:12,w:1.2},{c:19,w:1.2}]);
  [-12,-2,8].forEach(function(x){vWall(x,-14,-3);vWall(x,3,14)});
  vWall(16,3,14);
  box(22,WALL_H/2,-2.1,0.3,WALL_H,1.8,MAT.wall,{collide:true,tall:true});
  box(22,WALL_H/2, 2.1,0.3,WALL_H,1.8,MAT.wall,{collide:true,tall:true});
  box(22,2.95,0,0.3,0.7,2.4,MAT.wall,{});
})();
var cardDoorPanel=box(22,1.3,0,0.14,2.6,2.4,std(0x50626a,0.35,0.85),{cast:true});
var cardDoorCollider=addCollider(22,0,0.4,2.4,true);
box(22,1.62,0,0.16,0.7,1.7,MAT.glass,{});
sign("非常口 →",21.8,2.72,0,-Math.PI/2,"#14532d","#d8ffd8",1.9);
var dawnPlane=new THREE.Mesh(new THREE.PlaneGeometry(3.6,3.3),
  new THREE.MeshBasicMaterial({color:0xffe9c4}));
dawnPlane.position.set(82.6,1.65,0);dawnPlane.rotation.y=-Math.PI/2;scene.add(dawnPlane);
var dawnLight=new THREE.PointLight(0xffdfae,0,17,1.5);
dawnLight.position.set(81.2,2.2,0);scene.add(dawnLight);
sign("出口",81.8,2.72,0,-Math.PI/2,"#14532d","#d8ffd8",1.3);
sign("手術エリア",27.8,2.72,0,-Math.PI/2,"#14524a","#d8fff2",2.0);

var roomDefs=[
  {n:"病室",x:-17,z:3,ry:Math.PI,open:true},
  {n:"ナースステーション",x:-7,z:3,ry:Math.PI,open:true},
  {n:"配電室",x:3,z:3,ry:Math.PI,open:true},
  {n:"薬品庫",x:12,z:3,ry:Math.PI,open:true},
  {n:"待合室",x:19,z:3,ry:Math.PI,open:false},
  {n:"処置室",x:-17,z:-3,ry:0,open:false},
  {n:"病室 A",x:-7,z:-3,ry:0,open:true},
  {n:"手術室",x:3,z:-3,ry:0,open:true},
  {n:"診察室",x:15,z:-3,ry:0,open:true}
];
roomDefs.forEach(function(r){
  var side=r.z>0?-1:1;
  sign(r.n,r.x,2.62,r.z+side*0.18,r.ry,null,null,r.n.length>6?2.3:1.5);
  doorPanel(r.x,r.z,0,r.open,!r.open);
});

/* corridor dressing: handrails, skirting, pipes — segmented around doors */
function corridorSegments(doors){
  var segs=[],cur=-21.8;
  doors.slice().sort(function(a,b){return a-b}).forEach(function(d){
    segs.push([cur,d-0.75]);cur=d+0.75;
  });
  segs.push([cur,21.8]);
  return segs.filter(function(s){return s[1]-s[0]>0.6});
}
[[-2.8,[-17,-7,3,15]],[2.8,[-17,-7,3,12,19]]].forEach(function(cfg){
  var z=cfg[0],inward=z<0?1:-1;
  corridorSegments(cfg[1]).forEach(function(s){
    var len=s[1]-s[0],cx=(s[0]+s[1])/2;
    var rail=cyl(cx,0.95,z+inward*0.09,0.045,0.045,len,MAT.rail,{rz:Math.PI/2,seg:14});
    rail.castShadow=true;
    box(cx,0.09,z+inward*0.03,len,0.18,0.05,MAT.darkMetal,{});
    box(cx,1.32,z+inward*0.02,len,0.07,0.04,MAT.doorDark,{});
    for(var bx=s[0]+0.8;bx<s[1];bx+=3.6)
      box(bx,0.95,z+inward*0.045,0.05,0.05,0.1,MAT.darkMetal,{});
  });
});
[-1.85,1.85].forEach(function(z,i){
  cyl(0,3.06-i*0.14,z,0.075-i*0.02,0.075-i*0.02,43,MAT.pipe,{rz:Math.PI/2,seg:16});
});
[-14,-3,8,18].forEach(function(x){
  var valve=new THREE.Mesh(new THREE.TorusGeometry(0.13,0.025,10,22),MAT.red);
  valve.position.set(x,2.82,-1.85);valve.castShadow=true;scene.add(valve);
  cyl(x,2.95,-1.85,0.03,0.03,0.22,MAT.darkMetal,{});
});
/* moonlit windows on outer walls */
function windowUnit(x,z,ry){
  var g=new THREE.Group();g.position.set(x,1.85,z);g.rotation.y=ry;scene.add(g);
  var pane=new THREE.Mesh(new THREE.PlaneGeometry(1.7,1.5),
    new THREE.MeshLambertMaterial({color:0x24384c,emissive:0x5d7d9e,emissiveIntensity:0.55}));
  g.add(pane);
  var fm=MAT.darkMetal;
  [[0,0.79,1.82,0.08],[0,-0.79,1.82,0.08],[-0.89,0,0.08,1.66],[0.89,0,0.08,1.66],
   [0,0,0.05,1.5],[-0.44,0,0.04,1.5],[0.44,0,0.04,1.5],[0,0,1.7,0.05]].forEach(function(p){
    var bar=new THREE.Mesh(new THREE.BoxGeometry(p[2],p[3],0.06),fm);
    bar.position.set(p[0],p[1],0.02);g.add(bar);
  });
  // torn curtain half-covering
  var cur=new THREE.Mesh(new THREE.PlaneGeometry(0.8,1.55,14,1),MAT.curtain);
  var pos=cur.geometry.attributes.position;
  for(var i=0;i<pos.count;i++)pos.setZ(i,Math.sin(pos.getX(i)*11)*0.05);
  cur.geometry.computeVertexNormals();
  cur.position.set(-0.45,0,0.09);g.add(cur);
}
windowUnit(-17,13.82,Math.PI);windowUnit(-7,13.82,Math.PI);
windowUnit(3,13.82,Math.PI);windowUnit(12,13.82,Math.PI);
windowUnit(-7,-13.82,0);windowUnit(3,-13.82,0);windowUnit(15,-13.82,0);


/* ---- props (rounder, multi-part) ---- */
function part(parent,geo,mat,x,y,z){
  var m=new THREE.Mesh(geo,mat);
  m.position.set(x||0,y||0,z||0);m.castShadow=false;m.receiveShadow=true;
  parent.add(m);return m;
}
function bed(x,z,ry,blanketMat){
  var g=new THREE.Group();g.position.set(x,0,z);g.rotation.y=ry||0;scene.add(g);
  part(g,new THREE.BoxGeometry(1.0,0.13,2.2),MAT.bedFrame,0,0.55,0);
  var mat=part(g,new THREE.CapsuleGeometry(0.47,1.2,6,16),MAT.mattress,0,0.7,0);
  mat.rotation.x=Math.PI/2;mat.scale.set(1,1,0.36);
  // draped blanket with waves
  var bGeo=new THREE.PlaneGeometry(1.02,1.45,18,18),bp=bGeo.attributes.position;
  for(var i=0;i<bp.count;i++){
    var px=bp.getX(i),py=bp.getY(i);
    bp.setZ(i,Math.sin(px*9)*0.02+Math.sin(py*6)*0.025-Math.max(0,Math.abs(px)-0.42)*0.55);
  }
  bGeo.computeVertexNormals();
  var bl=part(g,bGeo,blanketMat||MAT.blanket,0,0.87,0.36);
  bl.rotation.x=-Math.PI/2;bl.material=blanketMat||MAT.blanket;
  var pil=part(g,new THREE.CapsuleGeometry(0.17,0.34,6,14),MAT.paper,0,0.84,-0.78);
  pil.rotation.z=Math.PI/2;pil.scale.set(1,1,0.62);
  [-1.08,1.08].forEach(function(dz){
    part(g,new THREE.CylinderGeometry(0.035,0.035,1.0,10),MAT.bedFrame,0,0.95,dz).rotation.z=Math.PI/2;
    [-0.46,0.46].forEach(function(dx)
      {part(g,new THREE.CylinderGeometry(0.03,0.03,0.62,10),MAT.bedFrame,dx,0.66,dz)});
    for(var bx=-0.3;bx<=0.31;bx+=0.3)
      part(g,new THREE.CylinderGeometry(0.016,0.016,0.4,8),MAT.bedFrame,bx,0.76,dz);
  });
  [[-0.44,-0.95],[0.44,-0.95],[-0.44,0.95],[0.44,0.95]].forEach(function(p){
    part(g,new THREE.CylinderGeometry(0.03,0.03,0.5,10),MAT.metal,p[0],0.27,p[1]);
    part(g,new THREE.SphereGeometry(0.055,12,10),MAT.darkMetal,p[0],0.055,p[1]);
  });
  var horiz=Math.abs(Math.sin(ry||0))>0.5;
  addCollider(x,z,horiz?2.3:1.1,horiz?1.1:2.3,false);
  return g;
}
function desk(x,z,ry){
  var g=new THREE.Group();g.position.set(x,0,z);g.rotation.y=ry||0;scene.add(g);
  part(g,new THREE.BoxGeometry(1.7,0.07,0.8),MAT.desk,0,0.74,0);
  part(g,new THREE.BoxGeometry(0.55,0.62,0.68),MAT.desk,0.52,0.38,0);
  [0.18,0.4,0.62].forEach(function(y){
    part(g,new THREE.BoxGeometry(0.46,0.03,0.02),MAT.darkMetal,0.52,y,0.35);
  });
  [[-0.78,-0.32],[-0.78,0.32]].forEach(function(p)
    {part(g,new THREE.BoxGeometry(0.06,0.74,0.06),MAT.darkMetal,p[0],0.37,p[1])});
  var paper=part(g,new THREE.BoxGeometry(0.42,0.014,0.3),MAT.paper,-0.32,0.79,0.05);
  paper.rotation.y=0.4;
  part(g,new THREE.CylinderGeometry(0.045,0.04,0.11,14),std(0xb8c4c0,0.4),0.15,0.83,-0.18);
  var lampArm=part(g,new THREE.CylinderGeometry(0.018,0.018,0.5,8),MAT.darkMetal,-0.7,1.0,-0.25);
  lampArm.rotation.z=0.5;
  part(g,new THREE.ConeGeometry(0.11,0.16,16,1,true),MAT.darkMetal,-0.58,1.22,-0.25);
  var horiz=Math.abs(Math.sin(ry||0))>0.5;
  addCollider(x,z,horiz?0.9:1.8,horiz?1.8:0.9,false);
  return g;
}
function shelf(x,z,ry){
  var g=new THREE.Group();g.position.set(x,0,z);g.rotation.y=ry||0;scene.add(g);
  for(var i=0;i<4;i++){
    part(g,new THREE.BoxGeometry(1.9,0.05,0.45),MAT.darkMetal,0,0.3+i*0.52,0);
    for(var j=0;j<3;j++){
      if(Math.random()<0.22)continue;
      var bx=-0.62+j*0.62+rand(-0.06,0.06),bh=rand(0.2,0.34);
      var bottle=part(g,new THREE.CylinderGeometry(0.055,0.06,bh,14),
        std([0x7d9b8a,0xa8b8a4,0x8a7d6b,0x6b7d8a,0x9b7d7d][(Math.random()*5)|0],0.22,0.1),
        bx,0.33+i*0.52+bh/2,rand(-0.08,0.08));
      part(g,new THREE.CylinderGeometry(0.022,0.035,0.07,10),bottle.material,
        bx,0.36+i*0.52+bh,bottle.position.z);
    }
  }
  [-0.92,0.92].forEach(function(dx)
    {part(g,new THREE.BoxGeometry(0.05,2.0,0.45),MAT.darkMetal,dx,1.0,0)});
  var horiz=Math.abs(Math.sin(ry||0))>0.5;
  addCollider(x,z,horiz?0.55:2.0,horiz?2.0:0.55,false);
  return g;
}
var lockers=[];
function locker(x,z,ry){
  var g=new THREE.Group();g.position.set(x,0,z);g.rotation.y=ry||0;scene.add(g);
  part(g,new THREE.BoxGeometry(0.62,1.9,0.5),MAT.locker,0,0.95,0);
  part(g,new THREE.BoxGeometry(0.54,1.78,0.03),MAT.doorDark,0,0.95,0.255);
  for(var i=0;i<3;i++)
    part(g,new THREE.BoxGeometry(0.38,0.032,0.02),MAT.black,0,1.64-i*0.09,0.275);
  part(g,new THREE.CapsuleGeometry(0.02,0.13,4,10),MAT.metal,0.2,1.0,0.29);
  part(g,new THREE.BoxGeometry(0.16,0.1,0.015),MAT.paper,-0.1,1.38,0.275);
  var horiz=Math.abs(Math.sin(ry||0))>0.5;
  addCollider(x,z,horiz?0.6:0.72,horiz?0.72:0.6,false);
  // front direction (+z local) — hide point sits just in front of the doors, clear of walls
  var fx=Math.sin(ry||0),fz=Math.cos(ry||0);
  lockers.push({x:x+fx*0.62,z:z+fz*0.62,lx:x,lz:z,fx:fx,fz:fz});
  return g;
}
function wheelchair(x,z,ry){
  var g=new THREE.Group();g.position.set(x,0,z);g.rotation.y=ry||0;scene.add(g);
  part(g,new THREE.BoxGeometry(0.55,0.07,0.5),MAT.doorDark,0,0.5,0);
  var back=part(g,new THREE.BoxGeometry(0.55,0.58,0.06),MAT.doorDark,0,0.84,-0.26);
  back.rotation.x=-0.08;
  [-0.31,0.31].forEach(function(dx){
    var wheel=part(g,new THREE.TorusGeometry(0.31,0.024,10,32),MAT.darkMetal,dx,0.31,-0.08);
    wheel.rotation.y=Math.PI/2;
    for(var s=0;s<6;s++){
      var spoke=part(g,new THREE.CylinderGeometry(0.008,0.008,0.6,6),MAT.metal,dx,0.31,-0.08);
      spoke.rotation.x=s*Math.PI/6;
    }
    var rim=part(g,new THREE.TorusGeometry(0.25,0.012,8,28),MAT.metal,dx*1.06,0.31,-0.08);
    rim.rotation.y=Math.PI/2;
    var small=part(g,new THREE.TorusGeometry(0.09,0.02,8,20),MAT.darkMetal,dx*0.8,0.09,0.3);
    small.rotation.y=Math.PI/2;
    part(g,new THREE.BoxGeometry(0.16,0.03,0.22),MAT.darkMetal,dx*0.72,0.14,0.42);
    var arm=part(g,new THREE.CapsuleGeometry(0.028,0.34,4,10),MAT.darkMetal,dx,0.68,0.02);
    arm.rotation.x=Math.PI/2;
  });
  addCollider(x,z,0.75,0.75,false);
  return g;
}
function ivStand(x,z){
  cyl(x,0.95,z,0.024,0.024,1.9,MAT.metal,{cast:true});
  cyl(x,0.05,z,0.24,0.3,0.08,MAT.darkMetal,{});
  for(var i=0;i<5;i++){
    var a=i/5*Math.PI*2;
    var leg=cyl(x+Math.cos(a)*0.2,0.05,z+Math.sin(a)*0.2,0.02,0.02,0.34,MAT.darkMetal,{});
    leg.rotation.z=Math.PI/2;leg.rotation.y=-a;
  }
  var bag=box(x+0.17,1.6,z,0.2,0.36,0.055,
    std(0xc8d4c2,0.35,0,{transparent:true,opacity:0.82}),{cast:true});
  var tubeCurve=new THREE.CatmullRomCurve3([
    new THREE.Vector3(x+0.17,1.42,z),new THREE.Vector3(x+0.3,1.05,z+0.1),
    new THREE.Vector3(x+0.12,0.75,z+0.22)]);
  var tube=new THREE.Mesh(new THREE.TubeGeometry(tubeCurve,16,0.012,6),
    std(0xd8e2d8,0.4,0,{transparent:true,opacity:0.7}));
  scene.add(tube);
  addCollider(x,z,0.42,0.42,false);
  return bag;
}
function curtain(x,z,ry){
  var geo=new THREE.PlaneGeometry(2.2,2.3,36,6),pos=geo.attributes.position;
  for(var i=0;i<pos.count;i++)
    pos.setZ(i,Math.sin(pos.getX(i)*7.5)*0.075+Math.sin(pos.getY(i)*3)*0.015);
  geo.computeVertexNormals();
  var m=new THREE.Mesh(geo,MAT.curtain);
  m.position.set(x,1.55,z);m.rotation.y=ry||0;m.castShadow=true;m.receiveShadow=true;scene.add(m);
  var rod=cyl(x,2.74,z,0.02,0.02,2.35,MAT.metal,{});
  rod.rotation.z=Math.PI/2;rod.rotation.y=ry||0;
  return m;
}
function poster(x,y,z,ry){
  var m=new THREE.Mesh(new THREE.PlaneGeometry(0.85,1.13),
    new THREE.MeshLambertMaterial({map:posterTex}));
  m.position.set(x,y,z);m.rotation.y=ry;m.rotation.z=0.03;scene.add(m);
}
function stain(x,z,r){
  var m=new THREE.Mesh(new THREE.CircleGeometry(r,26),
    new THREE.MeshLambertMaterial({color:0x2e1a16,transparent:true,opacity:0.72}));
  m.rotation.x=-Math.PI/2;m.position.set(x,0.012,z);m.receiveShadow=true;scene.add(m);
}
function chair(x,z,ry){
  var g=new THREE.Group();g.position.set(x,0,z);g.rotation.y=ry||0;scene.add(g);
  part(g,new THREE.BoxGeometry(0.46,0.05,0.44),MAT.desk,0,0.46,0);
  part(g,new THREE.BoxGeometry(0.46,0.5,0.05),MAT.desk,0,0.78,-0.21);
  [[-0.19,-0.18],[0.19,-0.18],[-0.19,0.18],[0.19,0.18]].forEach(function(p)
    {part(g,new THREE.CylinderGeometry(0.022,0.022,0.46,10),MAT.darkMetal,p[0],0.23,p[1])});
  addCollider(x,z,0.52,0.52,false);
  return g;
}

/* furnish rooms */
bed(-20.6,10.5,0);bed(-20.6,6.2,0,MAT.blanket2);bed(-14.8,12.6,Math.PI/2);
ivStand(-19.7,9.3);curtain(-18.6,8.4,0.2);desk(-14.2,5.2,Math.PI/2);chair(-13.4,5.2,-Math.PI/2);
locker(-21.4,13.3,Math.PI);
desk(-6.6,12.8,0);desk(-4.4,11.6,0);chair(-6.6,11.9,Math.PI);chair(-4.4,10.7,Math.PI);
shelf(-11.2,7.5,Math.PI/2);shelf(-2.9,7.5,-Math.PI/2);
locker(-11.3,13.3,Math.PI);locker(-10.6,13.3,Math.PI);
box(-7,1.05,6.2,3.4,0.1,0.9,MAT.desk,{cast:true,collide:true});
box(-7,0.5,6.2,3.4,1.0,0.8,MAT.doorDark,{});
var tvScreen=box(-9.6,1.5,13.55,1.15,0.75,0.08,
  std(0x11161a,0.25,0.3,{emissive:0x36444a,emissiveIntensity:0.5}),{});
box(-9.6,1.5,13.62,1.25,0.85,0.05,MAT.black,{});
shelf(0.2,12.9,0);shelf(6.8,7.5,-Math.PI/2);desk(6.4,12.4,0);locker(-1.3,4.2,0);
shelf(9.4,12.9,0);shelf(13.5,12.9,0);shelf(15.2,8,-Math.PI/2);desk(10.2,5.4,Math.PI/2);
bed(-9.8,-11.8,0);bed(-4.2,-11.8,0,MAT.blanket2);bed(-9.8,-6.4,0);curtain(-7,-9,0);
locker(-11.3,-13.3,0);ivStand(-8.8,-10.6);
box(3,0.95,-9,1.1,0.18,2.6,MAT.metal,{cast:true,collide:true});
box(3,0.45,-9,0.7,0.75,1.8,MAT.darkMetal,{});
cyl(3,2.85,-9,0.55,0.78,0.3,MAT.darkMetal,{cast:true});
cyl(3,2.68,-9,0.5,0.5,0.05,std(0xe8f0e2,0.4,0,{emissive:0xcfe0cc,emissiveIntensity:0.25}),{});
shelf(7.2,-12.9,0);locker(-1.3,-4.2,Math.PI);
desk(19.6,-11.6,0);chair(19.6,-10.7,Math.PI);bed(10.2,-12,0);
shelf(21.2,-8,-Math.PI/2);locker(9.2,-13.3,0);
curtain(13,-11.5,0.15);
var scareWheelchair=wheelchair(-13.5,1.6,0.7);wheelchair(8.5,-1.7,-2.2);wheelchair(17.5,1.7,2.8);
locker(-20.8,-2.3,0);locker(0.5,2.35,Math.PI);locker(14,-2.35,0);locker(20.6,2.35,Math.PI);
poster(-14,1.7,2.83,Math.PI);poster(6,1.7,-2.83,0);poster(-20,1.7,-2.83,0);
poster(-7,1.75,13.83,Math.PI);poster(15,1.75,-13.83,0);
stain(5.5,0.8,0.7);stain(-10,-0.6,0.55);stain(3,-7.6,0.8);stain(16.5,-5,0.5);
for(var i=0;i<12;i++){
  var pp=box(rand(-20,20),0.015,rand(-2.3,2.3),0.3,0.012,0.42,MAT.paper,{});
  pp.rotation.y=Math.random()*3;
}
/* ceiling light fixtures */
var ceilingLights=[];
function ceilingLight(x,z,idx,addLight,color){
  box(x,3.24,z,1.55,0.09,0.42,MAT.darkMetal,{});
  var tubeMat=std(0xdfe8da,0.4,0,{emissive:color||0xcfe0cc,emissiveIntensity:0});
  var tube=cyl(x,3.17,z,0.035,0.035,1.35,tubeMat,{});
  tube.rotation.z=Math.PI/2;
  var pl=new THREE.PointLight(color||0xcfe0cc,0,13,1.8);
  pl.position.set(x,2.88,z);if(addLight)scene.add(pl);
  ceilingLights.push({light:pl,mat:tubeMat,x:x,z:z,seed:idx*1.7,broken:idx===2||idx===4||idx===9});
}
[-18,-11,-4,3,10,17].forEach(function(x,idx){ceilingLight(x,0,idx,idx%2===0)});
[[-17,9],[-7,9],[3,9],[12,9],[-7,-9],[3,-9],[15,-9]].forEach(function(p,idx)
  {ceilingLight(p[0],p[1],idx+6,false)});


/* ================= 手術エリア / 院長室エリア / 地下霊安室 =================
   Each floor has its own palette, layout and props so it never reads as
   a repeat of the ward corridor. */
var monitorMats=[],surgLights=[],fridgeDoors=[],mistPlanes=[];
var surgLumps=[],instrTrays=[],portraits=[],warmLights=[],stretchers=[];
var officeDrawer=null,fallBook=null;
function floorOverlay(x,z,w,d,mat,y){
  var m=new THREE.Mesh(new THREE.PlaneGeometry(w,d),mat);
  m.rotation.x=-Math.PI/2;m.position.set(x,y||0.006,z);
  m.receiveShadow=true;scene.add(m);return m;
}
function ceilOverlay(x,z,w,d,mat){
  var m=new THREE.Mesh(new THREE.PlaneGeometry(w,d),mat);
  m.rotation.x=Math.PI/2;m.position.set(x,WALL_H-0.01,z);scene.add(m);return m;
}
/* sliding grand doors between floors */
var floorDoors=[];
function makeFloorDoor(x,mat){
  var panel=box(x,1.3,0,0.14,2.6,2.2,mat||std(0x50626a,0.35,0.85),{cast:true});
  box(x,1.62,0,0.16,0.7,1.5,MAT.glass,{}).position.x=x;
  var door={x:x,baseZ:0,panel:panel,collider:addCollider(x,0,0.4,2.2,true),
    open:false,anim:0,target:0};
  floorDoors.push(door);return door;
}
function setFloorDoor(door,open,instant,sound){
  if(door.open===open&&!instant)return;
  door.open=open;door.target=open?1:0;
  if(instant){door.anim=door.target;
    if(door.axis==="x")door.panel.position.x=door.baseX+door.anim*2.35;
    else door.panel.position.z=(door.baseZ||0)+door.anim*2.35}
  var ci=colliders.indexOf(door.collider);
  if(open&&ci>=0)colliders.splice(ci,1);
  if(!open&&ci<0)colliders.push(door.collider);
  var wi=wallBlockers.indexOf(door.collider);
  if(open&&wi>=0){wallBlockers.splice(wi,1);wallVersion++}
  if(!open&&wi<0){wallBlockers.push(door.collider);wallVersion++}
  if(sound){SFX.door();setTimeout(function(){SFX.clunk()},open?350:520)}
}
function updateFloorDoors(dt){
  floorDoors.forEach(function(d){
    if(d.anim!==d.target){
      d.anim+=clamp(d.target-d.anim,-dt*0.9,dt*0.9);
      if(d.axis==="x")d.panel.position.x=d.baseX+d.anim*2.35;
      else d.panel.position.z=(d.baseZ||0)+d.anim*2.35;
    }
  });
}
/* ---- 手術エリア: cold white / teal surgery floor, x 28..52 ---- */
(function buildSurgeryFloor(){
  floorOverlay(40,0,24,28,MAT.surgFloor);
  floorOverlay(40,0,24,2.2,std(0x2e6b62,0.4,0.1),0.012);
  ceilOverlay(40,0,24,28,std(0xc4d8d2,0.95));
  hWall(-14,28,52,null,MAT.surgWall);hWall(14,28,52,null,MAT.surgWall);
  hWall(3,28,52,[{c:32,w:1.2},{c:40,w:1.2},{c:48,w:1.2}],MAT.surgWall);
  hWall(-3,28,52,[{c:32,w:1.2},{c:40,w:1.2},{c:48,w:1.2}],MAT.surgWall);
  [36,44].forEach(function(x){vWall(x,3,14,null,MAT.surgWall);vWall(x,-14,-3,null,MAT.surgWall)});
  vWall(52,-14,-3,null,MAT.surgWall);vWall(52,3,14,null,MAT.surgWall);
  vWall(52,-3,3,[{c:0,w:2.2}],MAT.surgWall);
  var rooms=[
    {n:"手術室 1",x:32,z:3,ry:Math.PI},{n:"滅菌室",x:40,z:3,ry:Math.PI},
    {n:"回復室",x:48,z:3,ry:Math.PI},{n:"手術室 2",x:32,z:-3,ry:0},
    {n:"手術室 3",x:40,z:-3,ry:0},{n:"麻酔室",x:48,z:-3,ry:0}];
  rooms.forEach(function(r){
    var side=r.z>0?-1:1;
    sign(r.n,r.x,2.62,r.z+side*0.18,r.ry,"#14524a","#d8fff2",1.6);
    doorPanel(r.x,r.z,0,true,false);
  });
  sign("院長室 →",51.8,2.72,0,-Math.PI/2,"#3a2418","#f0dcc0",1.9);
  /* corridor: teal rails, cold ceiling lights, gurneys */
  [-2.8,2.8].forEach(function(z){
    var rail=cyl(40,0.95,z+(z<0?0.09:-0.09),0.045,0.045,23,MAT.metal,{rz:Math.PI/2,seg:14});
    rail.castShadow=true;
  });
  [31,37,43,49].forEach(function(x,idx){ceilingLight(x,0,20+idx,idx%2===0,0xbfe8e2)});
  [[34,8],[42,8],[48,8],[34,-8],[42,-8],[48,-8]].forEach(function(p,idx)
    {ceilingLight(p[0],p[1],30+idx,false,0xbfe8e2)});
  wheelchair(30.5,1.8,2.6);wheelchair(45.5,-1.8,-0.6);
  locker(29,-2.35,0);locker(50.8,2.35,Math.PI);
  stain(40,-6.4,0.9);stain(33,6.2,0.7);stain(47,0.6,0.55);
})();
function operatingTable(x,z,ry,lump){
  var g=new THREE.Group();g.position.set(x,0,z);g.rotation.y=ry||0;scene.add(g);
  part(g,new THREE.BoxGeometry(0.8,0.72,1.5),MAT.darkMetal,0,0.4,0);
  part(g,new THREE.BoxGeometry(1.05,0.14,2.5),MAT.metal,0,0.88,0);
  var pad=part(g,new THREE.CapsuleGeometry(0.46,1.5,6,16),MAT.tealSheet,0,1.0,0);
  pad.rotation.x=Math.PI/2;pad.scale.set(1,1,0.3);
  part(g,new THREE.BoxGeometry(0.5,0.09,0.42),MAT.paper,0,1.02,-1.18);
  [-0.56,0.56].forEach(function(dx){
    var rail=part(g,new THREE.CylinderGeometry(0.02,0.02,1.9,8),MAT.metal,dx,1.06,0);
    rail.rotation.x=Math.PI/2;
  });
  if(lump){
    var lumpMesh=part(g,new THREE.CapsuleGeometry(0.34,1.05,6,16),
      std(0xd8dcd2,0.98),0,1.12,0.14);
    lumpMesh.rotation.x=Math.PI/2;lumpMesh.scale.set(1,1,0.62);
    surgLumps.push({mesh:lumpMesh,x:x,z:z});
  }
  var horiz=Math.abs(Math.sin(ry||0))>0.5;
  addCollider(x,z,horiz?2.6:1.2,horiz?1.2:2.6,false);
  return g;
}
function surgicalLight(x,z,flickery){
  var g=new THREE.Group();g.position.set(x,0,z);scene.add(g);
  part(g,new THREE.CylinderGeometry(0.05,0.05,0.55,10),MAT.darkMetal,0,3.02,0);
  var arm=part(g,new THREE.CylinderGeometry(0.035,0.035,1.15,10),MAT.metal,0.42,2.78,0);
  arm.rotation.z=1.05;
  var head=part(g,new THREE.CylinderGeometry(0.62,0.72,0.16,28),MAT.metal,0.85,2.52,0);
  head.rotation.z=0.22;
  var bulbMat=std(0xeafff6,0.35,0,{emissive:0xc8f4e8,emissiveIntensity:2.2});
  for(var i=0;i<7;i++){
    var a=i/7*Math.PI*2;
    part(g,new THREE.SphereGeometry(0.075,12,10),bulbMat,
      0.85+Math.cos(a)*0.4,2.43,Math.sin(a)*0.4);
  }
  part(g,new THREE.SphereGeometry(0.1,14,12),bulbMat,0.85,2.42,0);
  var pl=new THREE.PointLight(0xc8f4e8,13,11,1.7);
  pl.position.set(x+0.85,2.35,z);scene.add(pl);
  surgLights.push({light:pl,mat:bulbMat,flickery:!!flickery,seed:Math.random()*9});
  return g;
}
function monitorUnit(x,z,ry,flat){
  var g=new THREE.Group();g.position.set(x,0,z);g.rotation.y=ry||0;scene.add(g);
  part(g,new THREE.CylinderGeometry(0.035,0.035,1.25,10),MAT.darkMetal,0,0.62,0);
  part(g,new THREE.CylinderGeometry(0.3,0.36,0.07,18),MAT.darkMetal,0,0.04,0);
  part(g,new THREE.BoxGeometry(0.86,0.6,0.09),MAT.black,0,1.5,0);
  var scrMat=new THREE.MeshBasicMaterial({map:ecgTex});
  if(flat)scrMat.color.setHex(0x5a2a24);
  var scr=part(g,new THREE.PlaneGeometry(0.78,0.52),scrMat,0,1.5,0.055);
  monitorMats.push({mat:scrMat,flat:!!flat,seed:Math.random()*9});
  addCollider(x,z,0.6,0.6,false);
  return g;
}
function instrumentTray(x,z){
  cyl(x,0.55,z,0.03,0.03,1.1,MAT.metal,{});
  cyl(x,0.05,z,0.26,0.32,0.07,MAT.darkMetal,{});
  var trayTop=box(x,1.12,z,0.72,0.04,0.5,MAT.metal,{cast:true});
  instrTrays.push({mesh:trayTop,x:x,z:z});
  for(var i=0;i<5;i++){
    var tool=box(x-0.26+i*0.13,1.16,z+rand(-0.12,0.12),0.025,0.015,0.3,MAT.metal,{});
    tool.rotation.y=rand(-0.4,0.4);
  }
  addCollider(x,z,0.7,0.55,false);
}
function anesthesiaMachine(x,z,ry){
  var g=new THREE.Group();g.position.set(x,0,z);g.rotation.y=ry||0;scene.add(g);
  part(g,new THREE.BoxGeometry(0.85,1.15,0.62),std(0x8fa8a2,0.45,0.5),0,0.62,0);
  part(g,new THREE.BoxGeometry(0.7,0.4,0.05),MAT.black,0,0.95,0.33);
  [-0.24,0,0.24].forEach(function(dx,i){
    part(g,new THREE.CylinderGeometry(0.09,0.09,0.62,14),
      std([0x4a7d8a,0x8a8a6a,0x6a8a7d][i],0.35,0.7),dx,1.5,-0.12);
  });
  var tubeCurve=new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.3,1.15,0.3),new THREE.Vector3(0.75,0.9,0.55),
    new THREE.Vector3(0.55,0.55,0.9)]);
  part(g,new THREE.TubeGeometry(tubeCurve,16,0.03,8),std(0x3a4448,0.8),0,0,0);
  addCollider(x,z,0.95,0.75,false);
  return g;
}
operatingTable(32,8.6,0,true);surgicalLight(31.2,8.6,false);
monitorUnit(33.7,7.4,-0.7,false);instrumentTray(30.9,7.2);ivStand(33.4,10.2);
anesthesiaMachine(30.2,10.6,0.5);desk(34.6,12.8,0);shelf(29,12.9,0);
operatingTable(32,-8.6,0,false);surgicalLight(31.2,-8.6,true);
monitorUnit(33.7,-7.4,-2.4,true);instrumentTray(30.9,-7.2);ivStand(33.4,-10.2);
operatingTable(40,-8.6,0,true);surgicalLight(39.2,-8.6,false);
monitorUnit(41.7,-7.4,-2.4,false);instrumentTray(38.9,-7.2);
anesthesiaMachine(42.2,-10.6,-0.5);shelf(37,-12.9,0);locker(43.3,-13.3,0);
shelf(38,12.9,0);shelf(42,12.9,0);desk(40,10.8,0);locker(43.3,13.3,Math.PI);
bed(46.6,10.5,0,MAT.tealSheet);bed(46.6,6.4,0);curtain(48.4,8.4,0.15);
ivStand(47.6,9.3);desk(50.4,12.8,0);
anesthesiaMachine(46.4,-8.8,0.4);anesthesiaMachine(49.6,-11.5,-0.4);
shelf(50.9,-6,-Math.PI/2);desk(48,-12.8,0);monitorUnit(48,-6.2,3.1,false);
/* 非常階段 door on the surgery corridor's south wall: a real framed
   door (not wall). Locked until the socho falls; then it stands ajar
   with cold air and a dark stairwell behind it. Interacting descends. */
var stairDoorGroup=new THREE.Group();
stairDoorGroup.position.set(35.42,0,-2.86);scene.add(stairDoorGroup);
var stairDoorPanel=(function(){
  /* dark stairwell recess behind the opening */
  var recess=box(36,1.25,-3.02,1.24,2.5,0.06,std(0x06090c,1),{});
  recess.receiveShadow=false;
  for(var i=0;i<3;i++)
    box(36,0.16+i*0.24,-2.98,1.05,0.09,0.05,std(0x1a242a,0.9),{});
  /* frame */
  box(35.36,1.25,-2.84,0.12,2.56,0.14,MAT.darkMetal,{cast:true});
  box(36.64,1.25,-2.84,0.12,2.56,0.14,MAT.darkMetal,{cast:true});
  box(36,2.52,-2.84,1.4,0.14,0.14,MAT.darkMetal,{cast:true});
  var panel=new THREE.Mesh(new THREE.BoxGeometry(1.14,2.4,0.08),
    std(0x3d5a5e,0.4,0.8));
  panel.position.set(0.57,1.2,0);panel.castShadow=true;panel.receiveShadow=true;
  stairDoorGroup.add(panel);
  var win=new THREE.Mesh(new THREE.BoxGeometry(0.34,0.6,0.1),MAT.glass);
  win.position.set(0.57,1.86,0);stairDoorGroup.add(win);
  var bar=new THREE.Mesh(new THREE.CylinderGeometry(0.028,0.028,0.86,10),MAT.metal);
  bar.rotation.z=Math.PI/2;bar.position.set(0.57,1.02,0.09);
  stairDoorGroup.add(bar);
  var knob=new THREE.Mesh(new THREE.SphereGeometry(0.05,14,12),MAT.metal);
  knob.position.set(1.02,1.05,0.09);stairDoorGroup.add(knob);
  return panel;
})();
sign("非常階段",36,2.78,-2.8,0,"#24383c","#c8f4fa",1.5);
var stairColdSlit=box(36.58,1.2,-2.8,0.07,2.3,0.03,
  new THREE.MeshBasicMaterial({color:0xbfe8ff}),{});
stairColdSlit.visible=false;stairColdSlit.userData.noCull=true;
var stairColdLight=new THREE.PointLight(0x9fd4f0,0,6,1.8);
stairColdLight.position.set(36,1.4,-2.1);scene.add(stairColdLight);
function setStairDoorVisual(){
  var open=typeof gameCleared!=="undefined"&&gameCleared;
  stairDoorGroup.rotation.y=open?-1.05:0;
  stairColdSlit.visible=open;
  stairColdLight.intensity=open?6:0;
}
/* ---- 院長室エリア: dark wood / red carpet director's office, x 52..76 ---- */
(function buildOfficeFloor(){
  floorOverlay(64,0,24,28,MAT.woodFloor);
  floorOverlay(64,0,24,3.2,MAT.carpet,0.012);
  floorOverlay(68,0,16,10,MAT.carpet,0.014);
  ceilOverlay(64,0,24,28,std(0x3a2c22,0.98));
  hWall(14,52,76,null,MAT.woodWall);hWall(-14,52,76,null,MAT.woodWall);
  hWall(2.5,52,60,[{c:56,w:1.2}],MAT.woodWall);
  hWall(-2.5,52,60,[{c:56,w:1.2}],MAT.woodWall);
  vWall(60,2.5,14,null,MAT.woodWall);vWall(60,-14,-2.5,null,MAT.woodWall);
  hWall(10,60,76,null,MAT.woodWall);hWall(-10,60,76,null,MAT.woodWall);
  vWall(76,-10,10,[{c:0,w:2.2}],MAT.woodWall);
  hWall(2.5,76,82,null,MAT.woodWall);hWall(-2.5,76,82,null,MAT.woodWall);
  vWall(82,-2.5,2.5,[{c:0,w:1.6}],MAT.woodWall);
  sign("秘書室",56,2.62,2.32,Math.PI,"#3a2418","#f0dcc0",1.5);
  doorPanel(56,2.5,0,true,false);
  sign("資料室",56,2.62,-2.32,0,"#3a2418","#f0dcc0",1.5);
  doorPanel(56,-2.5,0,true,false);
  sign("院長室",59.8,2.72,0,-Math.PI/2,"#3a2418","#f0dcc0",1.7);
  [55,58].forEach(function(x,idx){ceilingLight(x,0,40+idx,idx===0,0xffd9a8)});
  desk(56,12.6,0);chair(56,11.7,Math.PI);shelf(53.2,8,Math.PI/2);shelf(58.8,8,-Math.PI/2);
  locker(53,-13.3,0);
  shelf(53.4,-12.9,0);shelf(56,-12.9,0);shelf(58.6,-12.9,0);
  desk(56,-9.6,0);chair(56,-8.7,Math.PI);shelf(53.2,-6,Math.PI/2);
})();
function bookshelf(x,z,ry){
  var g=new THREE.Group();g.position.set(x,0,z);g.rotation.y=ry||0;scene.add(g);
  part(g,new THREE.BoxGeometry(2.2,2.7,0.42),std(0x3a281a,0.75),0,1.35,-0.06);
  var bookCols=[0x6e2a24,0x2e4a3a,0x2a3a5e,0x6e5a2a,0x4a2a4e,0x7d6a4a,0x38281e];
  for(var sh=0;sh<4;sh++){
    part(g,new THREE.BoxGeometry(2.05,0.05,0.36),std(0x4c3423,0.7),0,0.32+sh*0.62,0.08);
    var bx=-0.95;
    while(bx<0.9){
      var bw=rand(0.045,0.09),bh=rand(0.34,0.48);
      if(Math.random()>0.12)
        part(g,new THREE.BoxGeometry(bw,bh,0.26),
          std(bookCols[(Math.random()*bookCols.length)|0],0.9),bx+bw/2,0.35+sh*0.62+bh/2,0.1);
      bx+=bw+0.012;
    }
  }
  var horiz=Math.abs(Math.sin(ry||0))>0.5;
  addCollider(x,z,horiz?0.55:2.3,horiz?2.3:0.55,false);
  return g;
}
function portrait(x,y,z,ry,w,h){
  var g=new THREE.Group();g.position.set(x,y,z);g.rotation.y=ry;scene.add(g);
  part(g,new THREE.BoxGeometry(w+0.16,h+0.16,0.07),std(0x8a6a34,0.45,0.6),0,0,-0.02);
  var ptex=portraitTex.clone();ptex.needsUpdate=true;
  ptex.wrapS=THREE.RepeatWrapping;
  var p=part(g,new THREE.PlaneGeometry(w,h),
    new THREE.MeshLambertMaterial({map:ptex}),0,0,0.03);
  portraits.push({tex:ptex,x:x,z:z});
  return g;
}
function floorLamp(x,z){
  cyl(x,0.75,z,0.03,0.03,1.5,MAT.darkMetal,{});
  cyl(x,0.04,z,0.2,0.26,0.07,MAT.darkMetal,{});
  var shade=cyl(x,1.62,z,0.2,0.3,0.36,
    std(0xf0d9ae,0.9,0,{emissive:0xcc8a3a,emissiveIntensity:0.85,side:THREE.DoubleSide}),{});
  var pl=new THREE.PointLight(0xffc98a,9,10,1.8);
  pl.position.set(x,1.6,z);scene.add(pl);
  warmLights.push({light:pl,base:9,mat:shade.material,seed:Math.random()*9});
  addCollider(x,z,0.45,0.45,false);
}
(function furnishOffice(){
  /* grand desk before the far door, portrait watching over it */
  var deskG=new THREE.Group();deskG.position.set(71.6,0,0);scene.add(deskG);
  part(deskG,new THREE.BoxGeometry(1.5,0.1,3.4),std(0x2e1e12,0.5),0,0.78,0);
  [-1.35,1.35].forEach(function(dz){
    part(deskG,new THREE.BoxGeometry(1.3,0.72,0.62),std(0x3a281a,0.65),0,0.38,dz);
    [0.2,0.42,0.64].forEach(function(y)
      {part(deskG,new THREE.BoxGeometry(0.03,0.035,0.4),MAT.metal,-0.66,y,dz)});
  });
  part(deskG,new THREE.BoxGeometry(0.5,0.03,0.36),MAT.paper,-0.25,0.85,0.3).rotation.y=0.25;
  part(deskG,new THREE.BoxGeometry(0.42,0.03,0.3),MAT.paper,-0.2,0.85,-0.55).rotation.y=-0.3;
  var lampArm=part(deskG,new THREE.CylinderGeometry(0.02,0.02,0.55,8),MAT.darkMetal,0.45,1.1,-1.25);
  lampArm.rotation.z=0.45;
  part(deskG,new THREE.ConeGeometry(0.17,0.2,18,1,true),
    std(0x1e5a42,0.5,0.3,{emissive:0x2e8a62,emissiveIntensity:0.7,side:THREE.DoubleSide}),
    0.32,1.38,-1.25);
  officeDrawer=part(deskG,new THREE.BoxGeometry(0.6,0.17,0.85),
    std(0x3a281a,0.6),-0.32,0.63,0);
  part(deskG,new THREE.BoxGeometry(0.03,0.04,0.3),MAT.metal,-0.64,0.63,0);
  addCollider(71.6,0,1.6,3.5,false);
  fallBook=part(scene,new THREE.BoxGeometry(0.17,0.26,0.055),
    std(0x5a1e1e,0.8),65,1.66,9.32);
  var chairG=new THREE.Group();chairG.position.set(72.9,0,0);chairG.rotation.y=-Math.PI/2;scene.add(chairG);
  part(chairG,new THREE.BoxGeometry(0.62,0.09,0.58),MAT.leather,0,0.5,0);
  part(chairG,new THREE.BoxGeometry(0.62,0.95,0.09),MAT.leather,0,1.05,-0.28);
  part(chairG,new THREE.CylinderGeometry(0.04,0.04,0.5,10),MAT.darkMetal,0,0.25,0);
  addCollider(72.9,0,0.7,0.7,false);
  portrait(75.8,2.15,3.6,-Math.PI/2,1.15,1.5);
  portrait(75.8,2.15,-3.6,-Math.PI/2,1.15,1.5);
  portrait(68,1.95,9.8,Math.PI,1.5,1.95);
  portrait(68,1.95,-9.8,0,1.5,1.95);
  portrait(63,1.95,9.8,Math.PI,1.0,1.3);
  portrait(73,1.95,-9.8,0,1.0,1.3);
  [62.5,65,67.5,70,72.5].forEach(function(x){bookshelf(x,9.65,Math.PI);bookshelf(x,-9.65,0)});
  bookshelf(60.45,6,Math.PI/2);bookshelf(60.45,-6,-Math.PI/2);
  floorLamp(63.5,7.6);floorLamp(63.5,-7.6);floorLamp(74.6,7.6);floorLamp(74.6,-7.6);
  /* sofas + globe + grandfather clock */
  [[66,5.6,Math.PI],[66,-5.6,0]].forEach(function(cfg){
    var g=new THREE.Group();g.position.set(cfg[0],0,cfg[1]);g.rotation.y=cfg[2];scene.add(g);
    part(g,new THREE.BoxGeometry(2.2,0.42,0.85),MAT.leather,0,0.42,0);
    part(g,new THREE.BoxGeometry(2.2,0.62,0.22),MAT.leather,0,0.85,-0.34);
    [-1.02,1.02].forEach(function(dx)
      {part(g,new THREE.BoxGeometry(0.24,0.34,0.85),MAT.leather,dx,0.72,0)});
    addCollider(cfg[0],cfg[1],2.3,0.95,false);
  });
  var globe=part(scene,new THREE.SphereGeometry(0.42,24,18),std(0x8a7a52,0.6),61.6,1.05,-8.6);
  cyl(61.6,0.45,-8.6,0.05,0.09,0.9,MAT.darkMetal,{});
  addCollider(61.6,-8.6,0.7,0.7,false);
  var clockG=new THREE.Group();clockG.position.set(60.5,0,8.4);clockG.rotation.y=Math.PI/2;scene.add(clockG);
  part(clockG,new THREE.BoxGeometry(0.62,2.3,0.34),std(0x2e1e12,0.6),0,1.15,0);
  part(clockG,new THREE.CylinderGeometry(0.24,0.24,0.05,24),std(0xe8e0c8,0.7),0,1.92,0.19)
    .rotation.x=Math.PI/2;
  part(clockG,new THREE.BoxGeometry(0.4,0.85,0.03),MAT.glass,0,1.05,0.18);
  var pend=part(clockG,new THREE.CylinderGeometry(0.015,0.015,0.7,8),MAT.metal,0,1.15,0.1);
  part(clockG,new THREE.SphereGeometry(0.09,14,12),std(0xc8a44a,0.35,0.85),0,0.78,0.1);
  addCollider(60.5,8.4,0.5,0.75,false);
  /* chandelier */
  var ch=new THREE.Group();ch.position.set(68,2.72,0);scene.add(ch);
  part(ch,new THREE.CylinderGeometry(0.03,0.03,0.6,8),MAT.darkMetal,0,0.3,0);
  var ring=part(ch,new THREE.TorusGeometry(0.75,0.045,10,36),std(0x8a6a34,0.4,0.8),0,0,0);
  ring.rotation.x=Math.PI/2;
  for(var i=0;i<8;i++){
    var a=i/8*Math.PI*2;
    part(ch,new THREE.CylinderGeometry(0.025,0.03,0.22,8),MAT.paper,
      Math.cos(a)*0.75,0.13,Math.sin(a)*0.75);
    part(ch,new THREE.SphereGeometry(0.035,10,8),
      new THREE.MeshBasicMaterial({color:0xffd9a0}),
      Math.cos(a)*0.75,0.28,Math.sin(a)*0.75);
  }
  var chLight=new THREE.PointLight(0xffc98a,15,15,1.7);
  chLight.position.set(68,2.55,0);scene.add(chLight);
  warmLights.push({light:chLight,base:15,mat:null,seed:2.2});
  curtain(75.6,5.4,-Math.PI/2);curtain(75.6,-5.4,-Math.PI/2);
  stain(64,2.2,0.6);
})();
/* ---- 地下・霊安室 (offset area, reached by the 非常階段) ---- */
var MORGUE={x1:28,x2:52,z1:40,z2:64};
(function buildMorgue(){
  floorOverlay(40,52,24,24,MAT.morgueFloor);
  ceilOverlay(40,52,24,24,std(0x46545c,0.98));
  hWall(40,28,52,null,MAT.morgueWall);
  hWall(64,28,52,[{c:44,w:2.2}],MAT.morgueWall);
  vWall(42,64,70,null,MAT.morgueWall);vWall(46,64,70,null,MAT.morgueWall);
  hWall(70,42,46,[{c:44,w:1.6}],MAT.morgueWall);
  floorOverlay(44,67,4,6,MAT.morgueFloor);
  sign("出口",44,2.72,63.82,Math.PI,"#14532d","#d8ffd8",1.3);
  vWall(52,40,64,null,MAT.morgueWall);
  vWall(28,40,64,[{c:52,w:2.2}],MAT.morgueWall);
  vWall(34,40,49,null,MAT.morgueWall);vWall(34,55,64,null,MAT.morgueWall);
  sign("霊安室",33.8,2.72,52,-Math.PI/2,"#24383c","#c8f4fa",1.6);
  sign("非常階段",28.2,2.72,52,Math.PI/2,"#24383c","#c8f4fa",1.5);
  [31,38,44,49].forEach(function(x,idx){ceilingLight(x,52,50+idx,idx%2===0,0xbfe0f2)});
  [[40,45],[46,59],[40,59]].forEach(function(p,idx)
    {ceilingLight(p[0],p[1],56+idx,false,0xbfe0f2)});
  /* fridge wall on the east side: doors that can swing open */
  for(var rz=0;rz<3;rz++)for(var ry=0;ry<3;ry++){
    var fz=44.5+rz*7.5+(ry%2)*0.0, fy=0.55+ry*0.95;
    box(51.55,fy,fz,0.8,0.88,2.2,MAT.fridge,{cast:true});
    var hinge=new THREE.Group();hinge.position.set(51.12,fy,fz-1.05);scene.add(hinge);
    var door=part(hinge,new THREE.BoxGeometry(0.07,0.8,2.05),MAT.fridge,0,0,1.02);
    part(hinge,new THREE.CylinderGeometry(0.025,0.025,0.5,8),MAT.darkMetal,-0.09,0,1.85);
    part(hinge,new THREE.BoxGeometry(0.02,0.22,0.5),MAT.paper,-0.05,0.22,0.7);
    fridgeDoors.push({hinge:hinge,x:50.6,z:fz,open:0,target:0,timer:0});
  }
  addCollider(51.4,52,1.0,22,false);
  /* stretchers with sheeted shapes, coffins, sinks */
  function stretcher(x,z,ry,sheeted){
    var g=new THREE.Group();g.position.set(x,0,z);g.rotation.y=ry||0;scene.add(g);
    part(g,new THREE.BoxGeometry(0.75,0.08,2.15),MAT.metal,0,0.82,0);
    [[-0.3,-0.9],[0.3,-0.9],[-0.3,0.9],[0.3,0.9]].forEach(function(p){
      part(g,new THREE.CylinderGeometry(0.028,0.028,0.8,8),MAT.darkMetal,p[0],0.42,p[1]);
      part(g,new THREE.SphereGeometry(0.055,10,8),MAT.black,p[0],0.055,p[1]);
    });
    if(sheeted){
      var lump=part(g,new THREE.CapsuleGeometry(0.3,1.25,6,16),std(0xdde4e2,0.98),0,0.98,0);
      lump.rotation.x=Math.PI/2;lump.scale.set(1,1,0.55);
      part(g,new THREE.SphereGeometry(0.17,16,12),std(0xdde4e2,0.98),0,0.97,-0.82);
    }
    var horiz=Math.abs(Math.sin(ry||0))>0.5;
    addCollider(x,z,horiz?2.25:0.9,horiz?0.9:2.25,false);
    stretchers.push({g:g,x:x,z:z,ry:ry||0,sheeted:!!sheeted});
  }
  stretcher(38,46,0.1,true);stretcher(38,58,-0.08,true);
  stretcher(43,45,Math.PI/2,false);stretcher(43,59,Math.PI/2,true);
  stretcher(47,52,0,true);stretcher(31,47,0,false);
  function coffin(x,z,ry,openLid){
    var g=new THREE.Group();g.position.set(x,0,z);g.rotation.y=ry||0;scene.add(g);
    var shape=new THREE.Shape();
    shape.moveTo(-0.34,-1.0);shape.lineTo(0.34,-1.0);shape.lineTo(0.42,-0.25);
    shape.lineTo(0.3,1.0);shape.lineTo(-0.3,1.0);shape.lineTo(-0.42,-0.25);shape.closePath();
    var bodyGeo=new THREE.ExtrudeGeometry(shape,{depth:0.52,bevelEnabled:false});
    var bodyM=part(g,bodyGeo,MAT.coffin,0,0.56,0);
    bodyM.rotation.x=Math.PI/2;
    var lid=part(g,new THREE.ExtrudeGeometry(shape,{depth:0.07,bevelEnabled:false}),
      std(0x3a281a,0.6),openLid?0.55:0,openLid?0.72:0.6,0);
    lid.rotation.x=Math.PI/2;if(openLid)lid.rotation.z=0.5;
    part(g,new THREE.BoxGeometry(0.05,0.03,0.34),std(0xc8a44a,0.4,0.8),0,0.66,-0.35);
    part(g,new THREE.BoxGeometry(0.2,0.03,0.05),std(0xc8a44a,0.4,0.8),0,0.66,-0.35);
    addCollider(x,z,1.0,2.15,false);
  }
  coffin(36.5,61.5,0.12,false);coffin(39,61.8,-0.06,true);
  coffin(36.5,42.5,-0.1,true);coffin(49,43,0.2,false);coffin(49,61,-0.15,false);
  desk(31,57.5,Math.PI/2);shelf(29.2,44,Math.PI/2);locker(29.2,60.5,Math.PI/2);
  wheelchair(45,49,1.2);
  stain(42,52,0.8);stain(37,55,0.55);
  /* low white mist sheets drifting over the cold floor */
  for(var i=0;i<7;i++){
    var mist=new THREE.Mesh(new THREE.PlaneGeometry(rand(6,11),rand(3,5)),
      new THREE.MeshBasicMaterial({color:0xd8ecf4,transparent:true,opacity:0.07,
        depthWrite:false,side:THREE.DoubleSide,fog:false}));
    mist.rotation.x=-Math.PI/2;
    mist.position.set(rand(33,49),0.22+Math.random()*0.25,rand(43,61));
    mist.renderOrder=3;scene.add(mist);
    mistPlanes.push({mesh:mist,seed:Math.random()*9,baseX:mist.position.x});
  }
})();
/* doors between floors (created after the walls they sit in) */
var doorSurgery=makeFloorDoor(28,std(0x2e6b62,0.4,0.7));
var doorOffice=makeFloorDoor(52,std(0x3a281a,0.55,0.2));
var doorFinal=makeFloorDoor(76,std(0x2e1e12,0.5,0.3));
var doorMorgue={x:28,baseZ:52,
  panel:box(28,1.3,52,0.14,2.6,2.2,std(0x3d4a4e,0.4,0.8),{cast:true}),
  collider:addCollider(28,52,0.4,2.2,true),open:false,anim:0,target:0,isMorgue:true};
floorDoors.push(doorMorgue);
/* true-exit door in the morgue's south wall (slides sideways) */
var doorTrueExit={x:44,baseX:44,axis:"x",
  panel:box(44,1.3,64,2.2,2.6,0.14,std(0x2e4a44,0.4,0.7),{cast:true}),
  collider:addCollider(44,64,2.2,0.4,true),open:false,anim:0,target:0};
floorDoors.push(doorTrueExit);
var dawnPlane2=new THREE.Mesh(new THREE.PlaneGeometry(3.6,3.3),
  new THREE.MeshBasicMaterial({color:0xfff2d4}));
dawnPlane2.position.set(44,1.65,70.6);dawnPlane2.rotation.y=Math.PI;scene.add(dawnPlane2);
var dawnLight2=new THREE.PointLight(0xffdfae,0,17,1.5);
dawnLight2.position.set(44,2.2,68.8);scene.add(dawnLight2);

/* power panel + door lamp */
var panelGroup=new THREE.Group();panelGroup.position.set(3,0,13.6);scene.add(panelGroup);
part(panelGroup,new THREE.BoxGeometry(1.3,1.9,0.28),std(0x4c5650,0.45,0.65),0,1.45,0);
for(var pi=0;pi<6;pi++)
  part(panelGroup,new THREE.BoxGeometry(0.16,0.24,0.04),MAT.black,-0.42+(pi%3)*0.42,1.15+Math.floor(pi/3)*0.5,-0.16);
var panelLampMat=std(0x551111,0.4,0,{emissive:0xaa1818,emissiveIntensity:1.4});
part(panelGroup,new THREE.SphereGeometry(0.07,14,12),panelLampMat,0.42,2.12,-0.18);
sign("配電盤",3,2.72,13.78,Math.PI,"#3a3428","#f0e2b8",1.2);
addCollider(3,13.6,1.4,0.5,false);
var readerGroup=new THREE.Group();readerGroup.position.set(21.7,1.35,1.75);scene.add(readerGroup);
part(readerGroup,new THREE.BoxGeometry(0.14,0.5,0.34),MAT.darkMetal,0,0,0);
var readerLampMat=std(0x551111,0.4,0,{emissive:0xaa1818,emissiveIntensity:1.6});
part(readerGroup,new THREE.SphereGeometry(0.05,12,10),readerLampMat,-0.09,0.14,0);
sign("自動ドア",21.78,2.05,1.75,-Math.PI/2,"#24383c","#c8f4fa",1.25);

/* ---- lights ---- */
scene.add(new THREE.AmbientLight(0x2c3842,0.55));
scene.add(new THREE.HemisphereLight(0x3a4a54,0x0c0e0c,0.36));
var flash=new THREE.SpotLight(0xfff0d4,19,25,0.46,1,1.7);
flash.castShadow=true;flash.shadow.mapSize.set(isTouch?256:512,isTouch?256:512);
flash.shadow.bias=-0.002;flash.shadow.normalBias=0.025;
flash.shadow.camera.near=0.2;flash.shadow.camera.far=27;
scene.add(flash);scene.add(flash.target);
var fill=new THREE.PointLight(0xbfd4cc,2.4,6.5,1.8);
fill.userData.dynamicLight=true; /* always in the shader, see culling */
scene.add(fill);
/* Ally lights come from a fixed pool created up front. Creating or
   removing a PointLight mid-game changes the shader's light count
   and recompiles every material — a hard freeze on phones. Pool
   lights stay in the scene at intensity 0 when unused, so the
   count never changes while walking, recruiting or fusing. */
var allyLightPool=[];
for(var alpI=0;alpI<4;alpI++){
  var alpL=new THREE.PointLight(0xffd9a0,0,9,1.7);
  alpL.userData.dynamicLight=true;alpL.userData.allyPool=true;
  alpL.userData.inUse=false;alpL.position.set(0,-10,0);
  scene.add(alpL);allyLightPool.push(alpL);
}
function acquireAllyLight(color,dist){
  for(var i=0;i<allyLightPool.length;i++){
    var l=allyLightPool[i];
    if(!l.userData.inUse){
      l.userData.inUse=true;l.color.setHex(color);l.distance=dist;
      l.intensity=0;l.position.set(0,-10,0);return l;
    }
  }
  return null; /* pool exhausted: that ally simply has no glow */
}
function releaseAllyLight(l){
  if(l&&l.userData&&l.userData.allyPool){
    l.intensity=0;l.position.set(0,-10,0);l.userData.inUse=false;
  }
}
/* fake volumetric flashlight cone */
var flashCone=new THREE.Mesh(new THREE.ConeGeometry(1.7,6.5,28,1,true),
  new THREE.MeshBasicMaterial({color:0xffe9c0,transparent:true,opacity:0.016,
    blending:THREE.AdditiveBlending,depthWrite:false,side:THREE.DoubleSide,fog:false}));
flashCone.renderOrder=6;flashCone.userData.noCull=true;scene.add(flashCone);
/* floating dust */
var DUST_N=240,dustPos=new Float32Array(DUST_N*3);
for(var di=0;di<DUST_N;di++){
  dustPos[di*3]=rand(-22,24);dustPos[di*3+1]=rand(0.2,3.1);dustPos[di*3+2]=rand(-13,13);
}
var dustGeo=new THREE.BufferGeometry();
dustGeo.setAttribute("position",new THREE.BufferAttribute(dustPos,3));
var dust=new THREE.Points(dustGeo,new THREE.PointsMaterial({size:0.035,map:softTex,
  transparent:true,opacity:0.42,depthWrite:false,color:0xd8e2d2}));
scene.add(dust);

/* ================= SPECIES / ABILITIES ================= */
var ABILITIES={
  speed:{short:"⚡ 速度+18%",name:"すべる足",desc:"配置中、主人公の移動速度が18%アップする（歩き・ダッシュ・しゃがみすべて）。逃げる時も、広い廊下を渡る時も速い。"},
  stamina:{short:"✚ ダッシュ長持ち",name:"包帯の手当て",desc:"配置中、ダッシュのスタミナ消費が約58%減って約2.4倍長く走れ、スタミナの回復速度は2倍になる。"},
  light:{short:"☀ 周囲を照らす",name:"ともしび",desc:"配置中、その子の周囲約9mを暖かく照らし、主人公の周りも少し明るくなる。暗い部屋や、懐中電灯を消して進みたい時に。"},
  warn:{short:"◎ 気配を警告",name:"気配察知",desc:"配置中、16m以内に怨霊が近づくと、画面上部にその怨霊の名前つきで警告が出る。角の向こうの接近に早く気づける。"},
  range:{short:"◉ 駆けつけ迎撃",name:"駆けつけ翼",desc:"安全地帯の外の敵にも飛んで迎撃できる。迎撃は速く、回収後の再配置待ちも短い。移動して助ける翼。"},
  calm:{short:"☾ 見つかりにくい",name:"安らぎ",desc:"配置中、怨霊に見つかる距離が約22%短くなり、心拍と危険表示も穏やかになる。気づかれずに通り抜けたい時に。"},
  earguard:{short:"👂 咆哮しのぎ20%",name:"咆哮しのぎ",desc:"配置中1体につき、咆哮・メス・棺の圧を無効化する確率+20%（最大60%）。耳のある子同士の合体と耳の大きなボス系が持つ。最強スライムの咆哮無効は補正で、この特性とは別。"},
  triple:{short:"⚔ 瞬間移動・三連斬撃",name:"納棺の三連斬",desc:"迎撃時、怨霊のそばへ瞬間移動して三連斬撃を浴びせる。ボスにも一撃ごとに大きなダメージが入る、格別の迎撃。"},
  nare:{short:"● 円が粘る・敵が遅い",name:"培養の泥",desc:"配置中、安全地帯の円が崩れる速さが約半分になり、納棺師の圧でも円があまり狭まらない。円の中の怨霊は泥で遅くなる（通常30%減、ボス14%減）。置いた場所で粘るための特性。"}
};
/* shared ability-detail rendering: dock detail, dex, party cards,
   recruit banner and the fusion preview all read from here */
/* boss allies are in a different league: wider safe zone, faster and
   harder intercepts, more abilities, bigger bodies. 夜の納棺師 is the
   strongest of all, then 夜の総長. */
var BOSS_POWER={
  "夜の院長":{range:7.8,cooldown:2.8,dmg:2,scale:1.32,
    abilities:["range","stamina","earguard","speed"]},
  "夜の執刀医":{range:7.4,cooldown:3.2,dmg:2,scale:1.3,
    abilities:["light","warn","calm","stamina"]},
  "夜の総長":{range:8.8,cooldown:2.2,dmg:2,scale:1.45,
    abilities:["range","light","earguard","speed"]},
  "夜の納棺師":{range:9.8,cooldown:1.6,dmg:3,scale:1.55,
    abilities:["triple","range","light","earguard"]}
};
/* abilities are capped at four, however often a monster is fused.
   When a fusion would exceed four, the priority four stay
   automatically (strongest / most useful first) and the fusion
   preview names what drops, so there is no extra selection step. */
var MAX_ABILITIES=4;
var ABILITY_PRIORITY={triple:0,nare:1,range:2,earguard:3,light:4,warn:5,
  speed:6,stamina:7,calm:8};
function capAbilities(list,limit){
  var seen={},out=[];
  (list||[]).forEach(function(a){
    if(ABILITIES[a]&&!seen[a]){seen[a]=true;out.push(a)}
  });
  out.sort(function(x,y){
    return (ABILITY_PRIORITY[x]===undefined?99:ABILITY_PRIORITY[x])-
           (ABILITY_PRIORITY[y]===undefined?99:ABILITY_PRIORITY[y])});
  return out.slice(0,limit||MAX_ABILITIES);
}
function spAbilities(sp){return (sp.abilities||[sp.ability]).slice()}
function rangeForName(name,abilities){
  if(BOSS_POWER[name])return BOSS_POWER[name].range;
  return name==="なれのはて"?8.0:
    abilities.indexOf("range")>=0?5.2:4.4;
}
function abilityLinesHtml(abilities){
  return capAbilities(abilities).map(function(a){
    return '<div class="abLine"><span class="abName">'+
      tf("「{name}」",{name:abName(a)})+"</span>"+abDesc(a)+"</div>"}).join("");
}
function rangeLineHtml(range){
  return '<div class="rangeLine">'+
    tf("迎撃・安全地帯：半径 {r}m{note}。緑の円の中は安全地帯で、入った怨霊を自動で迎撃する。",
      {r:range.toFixed(1),
       note:t(range>4.4?"（通常 4.4m より広い）":"（通常の広さ）")})+"</div>";
}
var SPECIES={
  slime:{name:"アオスライム",ability:"speed",color:0x4fc3d9,
    traits:{body:"slime",color:0x4fc3d9,eyes:2,horns:false,wings:false,ears:false,lantern:false,bandage:false,hair:false,translucent:true}},
  bandage:{name:"ホウタイの患者",ability:"stamina",color:0xd8d2bc,
    rarity:{chance:0.50,mark:"○",label:"よく見かける"},
    traits:{body:"mummy",color:0xd8d2bc,eyes:2,horns:false,wings:false,ears:false,lantern:false,bandage:true,hair:false,translucent:false}},
  lantern:{name:"チョウチンの影",ability:"light",color:0xf2c063,
    rarity:{chance:0.45,mark:"○",label:"よく見かける"},
    traits:{body:"lantern",color:0xf2c063,eyes:1,horns:false,wings:false,ears:false,lantern:true,bandage:false,hair:false,translucent:false}},
  eyeball:{name:"ヒカリメ",ability:"warn",color:0xe8e4da,
    rarity:{chance:0.20,mark:"◆",label:"レア"},
    traits:{body:"eye",color:0xe8e4da,eyes:1,horns:true,wings:false,ears:false,lantern:false,bandage:false,hair:false,translucent:false}},
  bat:{name:"ヤミコウモリ",ability:"range",color:0x6a5588,
    rarity:{chance:0.30,mark:"◇",label:"少し珍しい"},
    traits:{body:"bat",color:0x6a5588,eyes:2,horns:false,wings:true,ears:true,lantern:false,bandage:false,hair:false,translucent:false}},
  dog:{name:"カゲイヌ",ability:"calm",color:0x39404e,
    rarity:{chance:0.35,mark:"◇",label:"少し珍しい"},
    traits:{body:"dog",color:0x39404e,eyes:2,horns:false,wings:false,ears:true,lantern:false,bandage:false,hair:false,translucent:false}},
  nurse:{name:"白衣のナース",ability:"stamina",abilities:["stamina","light"],color:0xd2d7ca,
    rarity:{chance:0.10,mark:"◆◆",label:"とてもレア"},
    traits:{body:"nurse",color:0xd2d7ca,eyes:2,horns:false,wings:false,ears:false,lantern:false,bandage:false,hair:true,translucent:false}},
  nare:{name:"なれのはて",ability:"calm",color:0x2e3328,
    traits:{body:"sludge",color:0x2e3328,eyes:1,horns:false,wings:false,ears:false,lantern:false,bandage:false,hair:false,translucent:false}},
  stitch:{name:"ヌイハリの患者",ability:"stamina",abilities:["stamina","warn"],color:0xcfc4a8,
    rarity:{chance:0.35,mark:"◇",label:"少し珍しい"},
    traits:{body:"mummy",color:0xcfc4a8,eyes:2,horns:false,wings:false,ears:false,lantern:false,bandage:true,hair:false,translucent:false}},
  monitor:{name:"モニターの目",ability:"warn",abilities:["warn","light"],color:0x2e4a4a,
    rarity:{chance:0.25,mark:"◆",label:"レア"},
    traits:{body:"eye",color:0x2e4a4a,eyes:1,horns:false,wings:false,ears:false,lantern:true,bandage:false,hair:false,translucent:false}},
  anesthesia:{name:"マスイの影",ability:"calm",abilities:["calm","range"],color:0x8a7ab8,
    rarity:{chance:0.30,mark:"◇",label:"少し珍しい"},
    traits:{body:"slime",color:0x8a7ab8,eyes:2,horns:false,wings:true,ears:false,lantern:false,bandage:false,hair:false,translucent:true}},
  boss:{name:"夜の院長",ability:"range",color:0x8a7a8e,
    traits:{body:"nurse",color:0x8a7a8e,coat:0x5d5066,eyes:2,horns:true,wings:true,ears:true,lantern:false,bandage:true,hair:true,translucent:false}},
  surgeon:{name:"夜の執刀医",ability:"light",color:0x3f6b5e,
    traits:{body:"nurse",color:0x3f6b5e,coat:0x2e5a4e,eyes:2,horns:false,wings:false,ears:false,lantern:true,bandage:true,hair:false,translucent:false}},
  socho:{name:"夜の総長",ability:"range",color:0x4a2432,
    traits:{body:"nurse",color:0x4a2432,coat:0x38182a,eyes:2,horns:true,wings:true,ears:true,lantern:true,bandage:true,hair:true,translucent:false}},
  nokanshi:{name:"夜の納棺師",ability:"calm",color:0x14161c,
    traits:{body:"nurse",color:0x14161c,coat:0x101216,eyes:2,horns:true,wings:true,ears:false,lantern:false,bandage:true,hair:false,translucent:false}}
};
function traitLabels(tr){
  var out=[];
  if(tr.horns)out.push(t("角"));if(tr.wings)out.push(t("翼"));if(tr.ears)out.push(t("耳"));
  if(tr.lantern)out.push(t("提灯"));if(tr.bandage)out.push(t("包帯"));if(tr.hair)out.push(t("長い髪"));
  if(tr.translucent)out.push(t("半透明"));out.push(t(tr.eyes===1?"大きな目":"目×2"));
  return out;
}

/* ---- monster mesh builder (smooth, multi-part) ---- */
function buildMonsterMesh(tr){
  var g=new THREE.Group();g.userData.noCull=true;
  var bodyMat=std(tr.color,0.42,0,tr.translucent?
    {transparent:true,opacity:0.74,emissive:tr.color,emissiveIntensity:0.28}:null);
  var darkMat=std(new THREE.Color(tr.color).multiplyScalar(0.55).getHex(),0.6);
  var body,headY=0.58,faceDir=0;
  if(tr.body==="sludge"){
    /* collapsed muddy sludge: irregular lumps, drips, bubbles, one droopy eye */
    var mud=std(0x2e3328,0.35),mud2=std(0x23281f,0.5),mud3=std(0x3a4030,0.3);
    body=part(g,new THREE.SphereGeometry(0.42,22,16),mud,0,0.24,0);
    body.scale.set(1.15,0.62,1.05);
    [[-0.3,0.34,0.1,0.26],[0.28,0.4,-0.08,0.3],[0.05,0.52,0.12,0.24],
     [-0.12,0.3,-0.28,0.22],[0.34,0.22,0.24,0.18]].forEach(function(l,i){
      var lump=part(g,new THREE.SphereGeometry(l[3],18,14),
        i%2?mud2:mud3,l[0],l[1],l[2]);
      lump.scale.y=0.75;
    });
    [[-0.38,0.18],[0.42,0.1],[0.1,-0.4],[-0.2,0.38]].forEach(function(dpos){
      var drip=part(g,new THREE.ConeGeometry(0.07,0.34,12),mud2,dpos[0],0.1,dpos[1]);
      drip.rotation.x=Math.PI;
      part(g,new THREE.SphereGeometry(0.055,12,10),mud3,dpos[0],0.03,dpos[1]);
    });
    [[-0.18,0.58,0.18,0.07],[0.22,0.62,0.05,0.055],[0.02,0.68,-0.12,0.045],
     [-0.34,0.44,-0.15,0.05]].forEach(function(bpos){
      part(g,new THREE.SphereGeometry(bpos[3],14,12),
        std(0x565e48,0.25,0,{transparent:true,opacity:0.8}),
        bpos[0],bpos[1],bpos[2]);
    });
    var eyeW=part(g,new THREE.SphereGeometry(0.1,18,14),
      std(0xd8d2bc,0.4,0,{emissive:0x555040,emissiveIntensity:0.4}),0.08,0.42,0.36);
    eyeW.scale.y=0.72;
    part(g,new THREE.SphereGeometry(0.045,14,12),MAT.black,0.1,0.39,0.44);
    var lid2=part(g,new THREE.SphereGeometry(0.105,18,10,0,Math.PI*2,0,Math.PI*0.55),
      mud2,0.08,0.46,0.36);
    lid2.rotation.x=0.5;
    var mouth2=part(g,new THREE.TorusGeometry(0.07,0.016,8,18,Math.PI),MAT.black,
      -0.05,0.24,0.42);
    mouth2.rotation.z=0.4;
    headY=0.42;g.userData.hasIris=true;
  }else if(tr.body==="dog"){
    body=part(g,new THREE.CapsuleGeometry(0.27,0.42,8,20),bodyMat,0,0.4,0);
    body.rotation.z=Math.PI/2;
    part(g,new THREE.SphereGeometry(0.22,24,18),bodyMat,0.4,0.58,0);
    var snout=part(g,new THREE.CapsuleGeometry(0.1,0.16,6,14),darkMat,0.62,0.5,0);
    snout.rotation.z=Math.PI/2;
    part(g,new THREE.SphereGeometry(0.05,12,10),MAT.black,0.76,0.54,0);
    var tailCurve=new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.44,0.48,0),new THREE.Vector3(-0.66,0.62,0.05),
      new THREE.Vector3(-0.72,0.86,0)]);
    part(g,new THREE.TubeGeometry(tailCurve,12,0.04,8),bodyMat,0,0,0);
    [[-0.26,-0.16],[0.26,-0.16],[-0.26,0.16],[0.26,0.16]].forEach(function(p){
      part(g,new THREE.CapsuleGeometry(0.055,0.2,6,12),bodyMat,p[0],0.17,p[1]);
      part(g,new THREE.SphereGeometry(0.07,12,10),darkMat,p[0]+0.03,0.05,p[1]);
    });
    headY=0.62;faceDir=1;
  }else if(tr.body==="lantern"){
    var pts=[];
    for(var i=0;i<=10;i++){
      var a=i/10*Math.PI;
      pts.push(new THREE.Vector2(0.1+Math.sin(a)*0.2,-0.3+i*0.06));
    }
    body=part(g,new THREE.LatheGeometry(pts,24),
      std(tr.color,0.65,0,{emissive:0xcc7a1a,emissiveIntensity:0.95}),0,0.58,0);
    for(var ri=0;ri<5;ri++){
      var rib=part(g,new THREE.TorusGeometry(0.285-Math.abs(ri-2)*0.035,0.012,8,32),
        std(0xa86a28,0.7),0,0.38+ri*0.11,0);
      rib.rotation.x=Math.PI/2;
    }
    part(g,new THREE.SphereGeometry(0.13,18,14),
      std(0xffe2a0,0.4,0,{emissive:0xffb84d,emissiveIntensity:2.2}),0,0.58,0);
    [0.92,0.24].forEach(function(y)
      {part(g,new THREE.CylinderGeometry(0.16,0.18,0.08,20),MAT.darkMetal,0,y,0)});
    var handle=part(g,new THREE.TorusGeometry(0.17,0.02,10,26,Math.PI),MAT.darkMetal,0,0.96,0);
    [-1,1].forEach(function(s){
      var arm=part(g,new THREE.CapsuleGeometry(0.035,0.2,6,12),darkMat,s*0.32,0.5,0);
      arm.rotation.z=s*0.7;
      part(g,new THREE.SphereGeometry(0.07,14,12),darkMat,s*0.14,0.06,0.05);
    });
    headY=0.62;
  }else if(tr.body==="eye"){
    body=part(g,new THREE.SphereGeometry(0.34,26,20),bodyMat,0,0.58,0);
    var iris=part(g,new THREE.SphereGeometry(0.16,24,18),
      std(0x7a2e26,0.3,0,{emissive:0x8a1a10,emissiveIntensity:0.85}),0,0.58,0.25);
    part(g,new THREE.SphereGeometry(0.075,18,14),MAT.black,0,0.58,0.38);
    part(g,new THREE.SphereGeometry(0.028,10,8),
      new THREE.MeshBasicMaterial({color:0xffffff}),0.05,0.66,0.43);
    for(var vi=0;vi<6;vi++){
      var va=vi/6*Math.PI*2;
      var vein=part(g,new THREE.TorusGeometry(0.3,0.008,6,24,0.9),
        std(0xa84a42,0.7),0,0.58,0.1);
      vein.rotation.z=va;vein.rotation.y=0.5;
    }
    var lid=part(g,new THREE.SphereGeometry(0.355,28,14,0,Math.PI*2,0,Math.PI*0.34),darkMat,0,0.6,0);
    lid.rotation.x=0.35;
    for(var ti=0;ti<5;ti++){
      var ta=ti/5*Math.PI*2;
      var tent=part(g,new THREE.CapsuleGeometry(0.035,0.24,6,10),darkMat,
        Math.cos(ta)*0.2,0.14,Math.sin(ta)*0.2);
      tent.rotation.z=Math.cos(ta)*0.5;tent.rotation.x=-Math.sin(ta)*0.5;
    }
    headY=0.58;g.userData.hasIris=true;
  }else if(tr.body==="nurse"){
    var dpts=[new THREE.Vector2(0.46,0),new THREE.Vector2(0.4,0.4),
      new THREE.Vector2(0.26,0.95),new THREE.Vector2(0.24,1.25),new THREE.Vector2(0.13,1.42)];
    var coatMat=tr.coat?std(tr.coat,0.92):MAT.dress;
    body=part(g,new THREE.LatheGeometry(dpts,24),coatMat,0,0.02,0);
    part(g,new THREE.SphereGeometry(0.185,26,20),MAT.skin,0,1.58,0).scale.y=1.16;
    if(tr.hair===false&&tr.coat){
      /* surgical cap + mask instead of hair */
      part(g,new THREE.SphereGeometry(0.205,26,16,0,Math.PI*2,0,Math.PI*0.55),
        std(0x7fb8a8,0.9),0,1.64,0).scale.y=1.1;
      part(g,new THREE.BoxGeometry(0.24,0.15,0.05),std(0xd8e8e2,0.95),0,1.5,0.16);
    }else{
      part(g,new THREE.SphereGeometry(0.2,26,16,0,Math.PI*2,0,Math.PI*0.6),MAT.hair,0,1.63,0).scale.y=1.14;
      for(var hi=-2;hi<=2;hi++){
        var strand=part(g,new THREE.CapsuleGeometry(0.045,0.62,6,10),MAT.hair,hi*0.07,1.18,0.15);
        strand.rotation.x=0.06;strand.scale.z=0.55;
      }
      part(g,new THREE.BoxGeometry(0.36,1.0,0.06),MAT.hair,0,1.1,-0.17);
    }
    [-1,1].forEach(function(s){
      var arm=part(g,new THREE.CapsuleGeometry(0.055,0.55,6,14),coatMat,s*0.29,1.02,0);
      arm.rotation.z=s*0.16;
      part(g,new THREE.SphereGeometry(0.06,14,12),MAT.skin,s*0.35,0.66,0).scale.y=1.5;
    });
    part(g,new THREE.BoxGeometry(0.3,0.09,0.22),std(0xeef0e6,0.9),0,1.82,-0.02).rotation.x=-0.18;
    part(g,new THREE.BoxGeometry(0.1,0.032,0.02),MAT.red,0,1.83,0.1);
    part(g,new THREE.BoxGeometry(0.032,0.1,0.02),MAT.red,0,1.83,0.1);
    headY=1.58;g.userData.hasIris=true;g.userData.tall=true;
  }else{
    // slime / mummy / bat round body
    /* partner slime: a wide, round jelly mound with two small side
       bumps — no teardrop/onion point on top (matches the icon) */
    body=part(g,new THREE.SphereGeometry(0.34,26,20),bodyMat,0,tr.body==="slime"?0.27:0.5,0);
    if(tr.body==="slime"){body.scale.set(1.28,0.74,1.06)}else{body.scale.y=1.08}
    if(tr.body==="slime"){
      part(g,new THREE.SphereGeometry(0.17,20,16),
        std(0xbfeef8,0.3,0,{transparent:true,opacity:0.55,emissive:0x6fc8dc,emissiveIntensity:0.5}),
        0,0.28,0).scale.set(1.25,0.72,1);
      [-1,1].forEach(function(s){
        var bump=part(g,new THREE.SphereGeometry(0.11,16,12),bodyMat,s*0.42,0.3,0.02);
        bump.scale.set(0.85,0.95,0.9);
        var cheek=part(g,new THREE.SphereGeometry(0.07,14,12),
          std(0xf2a8b8,0.7,0,{transparent:true,opacity:0.75}),s*0.24,0.27,0.31);
        cheek.scale.z=0.4;
      });
    }
    if(tr.body==="mummy"||tr.body==="bat"){
      [-1,1].forEach(function(s){
        var arm=part(g,new THREE.CapsuleGeometry(0.05,0.3,6,12),bodyMat,s*0.36,0.48,0.06);
        arm.rotation.z=s*0.85;arm.rotation.x=-0.35;
        part(g,new THREE.SphereGeometry(0.085,14,12),darkMat,s*0.16,0.06,0.08);
      });
    }
    headY=(tr.body==="slime"?0.34:0.56);
  }
  if(!g.userData.hasIris){
    var eyeXs=tr.eyes===1?[0]:[-0.13,0.13];
    eyeXs.forEach(function(dx){
      var r=tr.eyes===1?0.115:0.066;
      var ex=faceDir?0.55:dx,ez=faceDir?dx:0.29;
      part(g,new THREE.SphereGeometry(r,18,14),
        std(0xf6f3e8,0.3,0,{emissive:0x999070,emissiveIntensity:0.4}),ex,headY,ez);
      part(g,new THREE.SphereGeometry(r*0.48,14,12),MAT.black,
        faceDir?0.61:dx,headY,faceDir?dx:0.29+r*0.78);
      part(g,new THREE.SphereGeometry(r*0.2,8,8),
        new THREE.MeshBasicMaterial({color:0xffffff}),
        (faceDir?0.63:dx)+0.02,headY+r*0.35,(faceDir?dx:0.29+r*0.78)+0.02);
    });
    var mouth=part(g,new THREE.TorusGeometry(0.052,0.013,8,18,Math.PI),MAT.black,
      faceDir?0.6:0,headY-0.14,faceDir?0:0.31);
    mouth.rotation.z=Math.PI;if(faceDir)mouth.rotation.y=Math.PI/2;
    if(tr.body==="bat")[-0.045,0.045].forEach(function(dx)
      {part(g,new THREE.ConeGeometry(0.018,0.07,8),std(0xf2ead8,0.5),dx,headY-0.17,0.32)
        .rotation.x=Math.PI});
  }
  if(tr.horns&&tr.body!=="eye")[-1,1].forEach(function(s){
    var horn=part(g,new THREE.ConeGeometry(0.06,0.32,14),std(0xe6e0cc,0.55),
      s*0.19,headY+0.32,0);
    horn.rotation.z=-s*0.38;
  });
  if(tr.horns&&tr.body==="eye")[-1,1].forEach(function(s){
    var horn2=part(g,new THREE.ConeGeometry(0.055,0.3,14),std(0xe6e0cc,0.55),
      s*0.2,headY+0.34,-0.05);
    horn2.rotation.z=-s*0.4;
  });
  if(tr.ears)[-1,1].forEach(function(s){
    var ear=part(g,new THREE.ConeGeometry(0.095,0.32,14),bodyMat,
      faceDir?0.34:s*0.18,headY+0.28,faceDir?s*0.14:0);
    ear.rotation.z=faceDir?0:-s*0.22;if(faceDir)ear.rotation.x=s*0.22;
    var inner=part(g,new THREE.ConeGeometry(0.05,0.2,12),std(0xc98a9a,0.8),
      faceDir?0.37:s*0.18,headY+0.26,faceDir?s*0.14:0.045);
    inner.rotation.copy(ear.rotation);
  });
  if(tr.wings)[-1,1].forEach(function(s){
    var shape=new THREE.Shape();
    shape.moveTo(0,0);shape.quadraticCurveTo(0.34,0.3,0.66,0.34);
    shape.quadraticCurveTo(0.5,0.1,0.56,-0.08);
    shape.quadraticCurveTo(0.38,0.02,0.34,-0.16);
    shape.quadraticCurveTo(0.18,-0.02,0,-0.1);shape.closePath();
    var wing=part(g,new THREE.ExtrudeGeometry(shape,{depth:0.025,bevelEnabled:true,
      bevelThickness:0.012,bevelSize:0.012,bevelSegments:2}),
      std(0x453558,0.75,0,{side:THREE.DoubleSide}),-0.08,0.72,s*0.24);
    wing.rotation.y=s>0?-0.5:Math.PI+0.5;
    wing.rotation.z=0.25;
    g.userData["wing"+(s>0?"R":"L")]=wing;
  });
  if(tr.bandage&&tr.body!=="mummy"||tr.body==="mummy"){
    for(var bi=0;bi<5;bi++){
      var stripe=part(g,new THREE.TorusGeometry(0.345-bi*0.014,0.048,10,32),
        std(0xe8e2ce,0.95),0,0.26+bi*0.15,0);
      stripe.rotation.x=Math.PI/2+(bi-2)*0.14;
      stripe.scale.y=1.06;
    }
    var loose=part(g,new THREE.BoxGeometry(0.09,0.42,0.02),std(0xe8e2ce,0.95),0.32,0.4,0.14);
    loose.rotation.z=0.32;
  }
  if(tr.lantern&&tr.body!=="lantern"){
    part(g,new THREE.CylinderGeometry(0.11,0.11,0.25,18),
      std(0xf2c063,0.65,0,{emissive:0xcc7a1a,emissiveIntensity:1.3}),0.44,0.44,0.2);
    [0.58,0.3].forEach(function(y)
      {part(g,new THREE.CylinderGeometry(0.085,0.085,0.04,16),MAT.darkMetal,0.44,y,0.2)});
    var armL=part(g,new THREE.CylinderGeometry(0.02,0.02,0.36,8),MAT.darkMetal,0.31,0.64,0.11);
    armL.rotation.z=0.72;
  }
  if(tr.hair&&tr.body!=="nurse"){
    part(g,new THREE.SphereGeometry(0.36,26,14,0,Math.PI*2,0,Math.PI*0.55),MAT.hair,0,headY+0.14,0);
    for(var hi2=-2;hi2<=2;hi2++){
      var st=part(g,new THREE.CapsuleGeometry(0.04,0.4,6,10),MAT.hair,hi2*0.09,headY-0.18,0.27);
      st.scale.z=0.55;
    }
  }
  g.traverse(function(o){if(o.isMesh)o.castShadow=true});
  return g;
}
function makeLabel(scale){
  var c=document.createElement("canvas");c.width=384;c.height=128;
  var tex=new THREE.CanvasTexture(c);tex.colorSpace=THREE.SRGBColorSpace;
  var sp=new THREE.Sprite(new THREE.SpriteMaterial({map:tex,transparent:true,depthWrite:false}));
  sp.scale.set(1.7*(scale||1),0.57*(scale||1),1);
  sp.userData.setText=function(line1,line2,color){
    var ctx=c.getContext("2d");ctx.clearRect(0,0,384,128);
    ctx.textAlign="center";ctx.shadowColor="rgba(0,0,0,.95)";ctx.shadowBlur=9;
    fitFont(ctx,line1,44,368);
    ctx.fillStyle=color||"#f2ead8";ctx.fillText(line1,192,52);
    if(line2){fitFont(ctx,line2,36,368);
      ctx.fillStyle="#ffd9a0";ctx.fillText(line2,192,102)}
    tex.needsUpdate=true;
  };
  return sp;
}
/* subtle examinable markers: a small, slow glimmer (never a pickup) so
   documents / vaccine / culture tank / waiting monsters can be spotted
   in the dark without breaking the horror mood */
var examinableMarkers=[];
function makeSparkle(color,scale){
  var c=document.createElement("canvas");c.width=c.height=128;
  var ctx=c.getContext("2d");
  var g=ctx.createRadialGradient(64,64,2,64,64,60);
  g.addColorStop(0,"rgba(255,255,255,.95)");
  g.addColorStop(0.25,"rgba(255,255,255,.35)");
  g.addColorStop(1,"rgba(255,255,255,0)");
  ctx.fillStyle=g;ctx.fillRect(0,0,128,128);
  ctx.fillStyle="rgba(255,255,255,.9)";
  ctx.beginPath();
  ctx.moveTo(64,6);ctx.quadraticCurveTo(70,58,122,64);
  ctx.quadraticCurveTo(70,70,64,122);ctx.quadraticCurveTo(58,70,6,64);
  ctx.quadraticCurveTo(58,58,64,6);ctx.fill();
  var tex=new THREE.CanvasTexture(c);tex.colorSpace=THREE.SRGBColorSpace;
  var sp=new THREE.Sprite(new THREE.SpriteMaterial({map:tex,color:color,
    transparent:true,opacity:0.55,depthWrite:false,
    blending:THREE.AdditiveBlending,fog:false}));
  sp.scale.set(scale,scale,1);
  sp.userData={baseY:0,phase:Math.random()*6.28,scale:scale,dim:false};
  examinableMarkers.push(sp);
  return sp;
}
function updateExaminableMarkers(t){
  examinableMarkers.forEach(function(sp){
    if(!sp.visible)return;
    var u=sp.userData;
    var pulse=fxReduced()?0.5:0.5+0.5*Math.sin(t*2.1+u.phase);
    sp.material.opacity=u.dim?0.14+0.12*pulse:0.34+0.38*pulse;
    var s=u.scale*(fxReduced()?1:0.9+0.18*pulse);
    sp.scale.set(s,s,1);
    if(u.baseY)sp.position.y=u.baseY+(fxReduced()?0:Math.sin(t*1.7+u.phase)*0.045);
  });
  DOCS.forEach(function(d){
    var read=!!docsRead[d.id];
    if(d.marker)d.marker.userData.dim=read;
    if(d.outline)d.outline.material.opacity=read?0.14:
      (fxReduced()?0.32:0.26+0.16*(0.5+0.5*Math.sin(t*2.1+d.marker.userData.phase)));
    if(d.paper)d.paper.material.emissiveIntensity=read?0.35:0.8;
    if(d.glowLight)d.glowLight.intensity=read?0.7:1.7;
  });
  party.forEach(function(m){
    if(!m.marker)return;
    var show=m.location==="standby"||
      (m.species==="なれのはて"&&m.deployed&&!m.resting&&!m.leftParty);
    m.marker.visible=!!show;
    if(show)m.marker.position.set(m.x,
      (m.traits.body==="nurse"?2.5:1.62),m.z);
    m.marker.userData.baseY=0;
  });
}

/* fusion altar visual (safe zone) in nurse station */
var ALTAR={x:-9.2,z:10.7},SAFE_R=2.5; /* ring stays inside the nurse station */
/* a culture tank on every floor: swap + fusion anywhere, and entering
   its room during a boss fight makes the boss vanish (full-HP respawn) */
var ALTARS=[ALTAR,{x:40,z:12.1},{x:53.6,z:12.3},{x:32.6,z:62.2}];
function nearestAltarDist(){
  var best=1e9;
  ALTARS.forEach(function(a){
    var d=Math.hypot(player.x-a.x,player.z-a.z);
    if(d<best)best=d;
  });
  return best;
}
var altarSilhouette=null;
(function buildAltar(){
  box(ALTAR.x,0.35,ALTAR.z,1.5,0.7,1.1,MAT.darkMetal,{cast:true,collide:true});
  var liquid=new THREE.Mesh(new THREE.CylinderGeometry(0.52,0.52,1.55,28),
    std(0x3fae7a,0.2,0,{transparent:true,opacity:0.55,emissive:0x1d7a4d,emissiveIntensity:1.0}));
  liquid.position.set(ALTAR.x,1.55,ALTAR.z);scene.add(liquid);
  var glass=new THREE.Mesh(new THREE.CylinderGeometry(0.58,0.58,1.7,28,1,true),
    std(0xbfe0d8,0.08,0.3,{transparent:true,opacity:0.2,side:THREE.DoubleSide,depthWrite:false}));
  glass.position.set(ALTAR.x,1.58,ALTAR.z);scene.add(glass);
  cyl(ALTAR.x,2.48,ALTAR.z,0.62,0.62,0.14,MAT.darkMetal,{cast:true});
  cyl(ALTAR.x,0.78,ALTAR.z,0.62,0.66,0.16,MAT.darkMetal,{cast:true});
  altarSilhouette=new THREE.Mesh(new THREE.SphereGeometry(0.3,24,18),std(0x14201a,0.9));
  altarSilhouette.position.set(ALTAR.x,1.45,ALTAR.z);
  altarSilhouette.scale.y=1.25;scene.add(altarSilhouette);
  var al=new THREE.PointLight(0x5fd8a0,8,7.5,1.8);
  al.position.set(ALTAR.x,1.8,ALTAR.z);scene.add(al);
  sign("キメラ培養槽",ALTAR.x,2.88,ALTAR.z+0.2,Math.PI,"#14332a","#c8ffe0",1.9);
  var safeRing=new THREE.Mesh(new THREE.RingGeometry(SAFE_R-0.09,SAFE_R,56),
    new THREE.MeshBasicMaterial({color:0x5fd8a0,transparent:true,opacity:0.4,
      side:THREE.DoubleSide,depthWrite:false}));
  safeRing.rotation.x=-Math.PI/2;safeRing.position.set(ALTAR.x,0.03,ALTAR.z);
  scene.add(safeRing);
  var safeDisc=new THREE.Mesh(new THREE.CircleGeometry(SAFE_R,48),
    new THREE.MeshBasicMaterial({color:0x5fd8a0,transparent:true,opacity:0.07,
      side:THREE.DoubleSide,depthWrite:false}));
  safeDisc.rotation.x=-Math.PI/2;safeDisc.position.set(ALTAR.x,0.02,ALTAR.z);
  scene.add(safeDisc);
  var altarSparkle=makeSparkle(0x8fe3ae,0.46);
  altarSparkle.position.set(ALTAR.x+0.58,2.02,ALTAR.z+0.42);
  altarSparkle.userData.baseY=2.02;
  scene.add(altarSparkle);
})();
function buildCultureTank(x,z,signRy){
  box(x,0.35,z,1.5,0.7,1.1,MAT.darkMetal,{cast:true,collide:true});
  var liquid=new THREE.Mesh(new THREE.CylinderGeometry(0.52,0.52,1.55,28),
    std(0x3fae7a,0.2,0,{transparent:true,opacity:0.55,emissive:0x1d7a4d,emissiveIntensity:1.0}));
  liquid.position.set(x,1.55,z);scene.add(liquid);
  var glass=new THREE.Mesh(new THREE.CylinderGeometry(0.58,0.58,1.7,28,1,true),
    std(0xbfe0d8,0.08,0.3,{transparent:true,opacity:0.2,side:THREE.DoubleSide,depthWrite:false}));
  glass.position.set(x,1.58,z);scene.add(glass);
  cyl(x,2.48,z,0.62,0.62,0.14,MAT.darkMetal,{cast:true});
  cyl(x,0.78,z,0.62,0.66,0.16,MAT.darkMetal,{cast:true});
  var sil=new THREE.Mesh(new THREE.SphereGeometry(0.3,24,18),std(0x14201a,0.9));
  sil.position.set(x,1.45,z);sil.scale.y=1.25;scene.add(sil);
  var al=new THREE.PointLight(0x5fd8a0,8,7.5,1.8);
  al.position.set(x,1.8,z);scene.add(al);
  sign("キメラ培養槽",x,2.88,z+(signRy===Math.PI?0.2:-0.2),signRy,"#14332a","#c8ffe0",1.9);
  var ring=new THREE.Mesh(new THREE.RingGeometry(SAFE_R-0.09,SAFE_R,56),
    new THREE.MeshBasicMaterial({color:0x5fd8a0,transparent:true,opacity:0.4,
      side:THREE.DoubleSide,depthWrite:false}));
  ring.rotation.x=-Math.PI/2;ring.position.set(x,0.03,z);scene.add(ring);
  var disc=new THREE.Mesh(new THREE.CircleGeometry(SAFE_R,48),
    new THREE.MeshBasicMaterial({color:0x5fd8a0,transparent:true,opacity:0.07,
      side:THREE.DoubleSide,depthWrite:false}));
  disc.rotation.x=-Math.PI/2;disc.position.set(x,0.02,z);scene.add(disc);
  var spark=makeSparkle(0x8fe3ae,0.46);
  spark.position.set(x+0.58,2.02,z+0.42);spark.userData.baseY=2.02;
  scene.add(spark);
}
buildCultureTank(40,12.1,Math.PI);      /* 手術エリア・滅菌室 */
buildCultureTank(53.6,12.3,Math.PI);    /* 院長室エリア・秘書室 */
buildCultureTank(32.6,62.2,Math.PI);    /* 地下・霊安室 */


/* ---- documents: read in place, recorded in the log; boss-fusion clues ---- */
var DOCS=[
 {id:"docNurse",room:"ナースステーション（培養液の部屋）",x:-6.6,z:12.8,y:0.86,
  title:"研究記録 一 ― 培養槽のメモ",
  pages:["「白衣と包帯。まだ足りない。\n合わせた子が、院長の半身。\n\n病棟エリアを越えるまでは、槽が受け付けない。」",
         "（欄外、震えた字）\n「同じ記録を、次の場所にも。\n忘れても、紙が覚えている。」"]},
 {id:"docExam",room:"診察室",x:19.6,z:-11.6,y:0.86,
  title:"カルテ ― 影と翼について",
  pages:["「犬の影に、蝙蝠の羽。\n耳と翼の子。院長の、もう半身。\n\n普通の子同士じゃ、届かない。」"]},
 {id:"docSurgery",room:"手術室",x:3,z:-9,y:1.12,
  title:"手術記録 ― 最後の配合",
  pages:["「半身と半身。白衣×包帯、影×翼。\n槽で重ねる。\n\n夜の院長、目覚める。\n傍らにいる間は、二度と生まれない。」"]},
 {id:"docPharmacy",room:"薬品庫",x:10.2,z:5.4,y:0.86,
  title:"薬品庫のメモ ― 集め直しについて",
  pages:["「親が消えた種類、また寄ってくる。\n恐れるな。集め直しも、配合。」"]},
 {id:"docF2Boss",room:"手術室 1",x:34.6,z:12.8,y:0.86,
  title:"手術記録 ― 院長配合・完全版",
  pages:["「院長、完全版。\n白衣のナース×ホウタイの患者。\nカゲイヌ×ヤミコウモリ。\n\n生まれた二体を、槽で。\n病棟エリアを越えた今なら、できる。」"]},
 {id:"docF2Curse",room:"麻酔室",x:48,z:-12.8,y:0.86,
  title:"麻酔記録 ― 執刀医の呪い",
  pages:["「執刀医が来たら、エリア全体が呪われる。\n回収した子はしばらく戻せない。枠が黒く染まる。\n\n培養液の部屋へ。執刀医は消える。\n次は、体力全回復で来る。」"]},
 {id:"docF3Surgeon",room:"資料室",x:56,z:-9.6,y:0.86,
  title:"院長室資料 ― 執刀医配合",
  pages:["「執刀医も、半身ふたつ。\nモニターの目×ヌイハリの患者。\nマスイの影×カゲイヌ。\n\n二体を槽で重ねる。\n手術エリアを越えた後で。」"]},
 {id:"docF3Socho",room:"院長室",x:71.35,z:0.3,y:0.88,
  title:"総長の覚書 ― 最後の配合",
  pages:["「総長＝院長×執刀医。それだけ。\n\nただし、総長を倒すまでは槽が拒む。\n倒した後だけ、受け付ける。」"]},
 {id:"docWardA",room:"病室A",x:-10.5,z:-12.6,y:0.86,stand:true,
  title:"看護記録 ― 人形の患者",
  pages:["「病室Aの子は、人形を離さない。\n夜になると、人形だけが廊下を見ている。\n\n配置した子の円の中なら、怨霊は手出しできない。\n円の外で迎撃を見届けると、仲間になることがある。」"],
  slime:["人形さん、廊下を見張ってたんだね。","円の中なら安全だよ。ぼくがまもる。"]},
 {id:"docSurg2",room:"手術室2",x:34.6,z:-12.8,y:0.86,stand:true,
  title:"手術記録 ― 段階について",
  pages:["「大きな怨霊は、弱ると姿勢を変える。\n怯んで下がった時が、置き直しの合図。\n\n第二段階、最終段階。\nそのたび、取り巻きが寄ってくる。」"],
  slime:["怯んだら置き直す、だね。覚えたよ。","段階が進むと、もっと怖くなるんだ……"]},
 {id:"docSterile",room:"滅菌室（培養液の部屋）",x:43.4,z:12.8,y:0.86,stand:true,
  title:"滅菌室のメモ ― 合体のすすめ",
  pages:["「合体した子は、親の能力を最大4つまで持つ。\n円は広く、ひびは入りにくい。\n\n合体せずにも進める。けれど、楽なのは合体だ。」"],
  slime:["合体すると、強くなるよ。","ぼく以外の子同士で、試してみて。"]},
 {id:"docSecretary",room:"秘書室（培養液の部屋）",x:58.6,z:12.6,y:0.86,stand:true,
  title:"秘書の覚書 ― 院長の癖",
  pages:["「院長は、同じ場所に居座る者を狙う。\n円がひび割れたら、場所を変えること。\n\n咆哮は赤い円の中だけ。\n円の外の配置は、残る。」"],
  slime:["居座りすぎ注意、だね。","赤い円の外に置けば、咆哮も平気だよ。"]},
 {id:"docMorgueNorth",room:"地下・霊安室（冷蔵庫前）",x:47.5,z:43.2,y:0.86,stand:true,
  title:"霊安室の記録 ― 冷蔵庫",
  pages:["「冷蔵庫が開く音がしたら、配置を見直す。\n中から出るのは、取り巻きだけとは限らない。\n\n納棺師の段階が進むほど、扉はよく開く。」"],
  slime:["扉の音がしたら、置き直そうね。","さむい記録だね……"]},
 {id:"docMorgue",room:"地下・霊安室",x:31,z:57.5,y:0.86,
  title:"霊安室の記録 ― 納棺師",
  pages:["「納棺師が来たら、安全地帯が狭まる。\n冷蔵庫が開く。中から、怨霊。\n\n培養液の場所へ。納棺師は消える。\n次は、体力全回復で来る。」",
   "「納棺師は配合では生まれない。夜明けを見た者が、もう一度この病院へ戻る時、彼は何も言わず同行する。」"]}
];
var docsRead={};
DOCS.forEach(function(d){
  /* documents whose spot has no desk get a small side table, so the
     paper always rests on a visible surface instead of floating */
  if(d.stand){
    box(d.x,d.y-0.04,d.z,0.64,0.04,0.5,MAT.metal,{cast:true});
    [[-0.27,-0.2],[0.27,-0.2],[-0.27,0.2],[0.27,0.2]].forEach(function(p){
      cyl(d.x+p[0],(d.y-0.06)/2,d.z+p[1],0.022,0.022,d.y-0.06,MAT.darkMetal,{});
    });
    box(d.x,0.18,d.z,0.56,0.03,0.42,MAT.darkMetal,{});
    addCollider(d.x,d.z,0.7,0.56,false);
  }
  /* read in place, never picked up: warm outline, faint glow and a
     small glimmer make the paper findable in the dark */
  d.outline=box(d.x,d.y-0.014,d.z,0.52,0.014,0.4,
    new THREE.MeshBasicMaterial({color:0xffd9a0,transparent:true,opacity:0.32,
      depthWrite:false}),{});
  d.outline.rotation.y=0.4;d.outline.renderOrder=2;
  d.paper=box(d.x,d.y,d.z,0.42,0.03,0.3,
    std(0xe8e2cc,0.85,0,{emissive:0x9a7a44,emissiveIntensity:0.8}),{});
  d.paper.rotation.y=0.4;
  d.glowLight=new THREE.PointLight(0xffd9a0,1.7,2.6,1.8);
  d.glowLight.position.set(d.x,d.y+0.38,d.z);
  scene.add(d.glowLight);
  d.marker=makeSparkle(0xffd9a0,0.34);
  d.marker.position.set(d.x+0.24,d.y+0.3,d.z);
  d.marker.userData.baseY=d.y+0.3;
  scene.add(d.marker);
  d.label=makeLabel(0.42);
  d.label.userData.setText(t("書類"),"","#ffe9c4");
  d.label.position.set(d.x,d.y+0.42,d.z);
  scene.add(d.label);
});
function nearestDoc(maxDist){
  var best=null,bd=maxDist||1.9;
  DOCS.forEach(function(d){
    var dist=Math.hypot(player.x-d.x,player.z-d.z);
    if(dist<bd){bd=dist;best=d}
  });
  return best;
}


/* ---- chimera-release vaccine: after clearing with 「なれのはて」,
   it appears glowing on the floor of the first room (the start ward).
   Used on the spot (not collected); restores the partner slime. ---- */
var SLIME_DEX_NORMAL="相棒のスライム。雨宿りの廃病院で、ずっとそばにいてくれる。配置すると移動が速くなる。";
var SLIME_DEX_RESTORED="相棒のスライム。私に対して何か言いたいことがあるようだ。もしかしたら「なれのはて」のままでいたかったのだろうか。あとでまた培養液の部屋に……。";
var vaccineUsed=false,slimeRestored=false,vaccineLabel=null;
var VACCINE={x:-16.4,z:10.6};
var vaccineGroup=null,vaccineVial=null,vaccineBottle=null,vaccineBeam=null,vaccineRing=null,vaccineLight=null;
(function buildVaccine(){
  vaccineGroup=new THREE.Group();vaccineGroup.userData.noCull=true;
  vaccineGroup.position.set(VACCINE.x,0,VACCINE.z);
  vaccineRing=new THREE.Mesh(new THREE.RingGeometry(0.62,0.8,48),
    new THREE.MeshBasicMaterial({color:0x7fe8ff,transparent:true,opacity:0.85,
      side:THREE.DoubleSide,depthWrite:false}));
  vaccineRing.rotation.x=-Math.PI/2;vaccineRing.position.y=0.04;vaccineRing.renderOrder=3;
  vaccineGroup.add(vaccineRing);
  var disc=new THREE.Mesh(new THREE.CircleGeometry(0.8,40),
    new THREE.MeshBasicMaterial({color:0x7fe8ff,transparent:true,opacity:0.16,
      side:THREE.DoubleSide,depthWrite:false}));
  disc.rotation.x=-Math.PI/2;disc.position.y=0.03;disc.renderOrder=2;
  vaccineGroup.add(disc);
  vaccineBeam=new THREE.Mesh(new THREE.CylinderGeometry(0.2,0.55,2.5,24,1,true),
    new THREE.MeshBasicMaterial({color:0x9fefff,transparent:true,opacity:0.16,
      blending:THREE.AdditiveBlending,depthWrite:false,side:THREE.DoubleSide,fog:false}));
  vaccineBeam.position.y=1.25;vaccineBeam.renderOrder=4;
  vaccineGroup.add(vaccineBeam);
  /* open medical tray on the floor so the item reads as a physical
     object left in the room, not just a floating prompt */
  var tray=new THREE.Group();tray.rotation.y=0.4;vaccineGroup.add(tray);
  part(tray,new THREE.BoxGeometry(1.05,0.05,0.68),MAT.metal,0,0.07,0);
  part(tray,new THREE.BoxGeometry(1.05,0.09,0.04),MAT.metal,0,0.11,0.32);
  part(tray,new THREE.BoxGeometry(1.05,0.09,0.04),MAT.metal,0,0.11,-0.32);
  part(tray,new THREE.BoxGeometry(0.04,0.09,0.68),MAT.metal,0.51,0.11,0);
  part(tray,new THREE.BoxGeometry(0.04,0.09,0.68),MAT.metal,-0.51,0.11,0);
  var caseLid=part(tray,new THREE.BoxGeometry(1.05,0.68,0.04),
    std(0x2e4a4e,0.5,0.4),0,0.38,-0.44);
  caseLid.rotation.x=-0.5;
  part(tray,new THREE.BoxGeometry(0.3,0.1,0.02),
    std(0xe8f4f6,0.6),0,0.42,-0.5).rotation.x=-0.5;
  /* vaccine vial standing on the tray: glass bottle, glowing cyan
     liquid, metal cap, white label with a red cross */
  vaccineBottle=new THREE.Group();
  vaccineBottle.position.set(0.34,0.1,0.1);
  part(vaccineBottle,new THREE.CylinderGeometry(0.105,0.105,0.3,20),
    std(0x35c8e8,0.2,0,{emissive:0x1a9ec4,emissiveIntensity:1.7}),0,0.17,0);
  part(vaccineBottle,new THREE.CylinderGeometry(0.13,0.13,0.38,20,1,true),
    std(0xcfeef5,0.08,0.2,{transparent:true,opacity:0.32,side:THREE.DoubleSide,depthWrite:false}),0,0.2,0);
  part(vaccineBottle,new THREE.CylinderGeometry(0.13,0.13,0.03,20),
    std(0xcfeef5,0.15,0.2,{transparent:true,opacity:0.5}),0,0.02,0);
  part(vaccineBottle,new THREE.CylinderGeometry(0.135,0.135,0.17,20,1,true),
    std(0xf2f0e4,0.7,0,{side:THREE.DoubleSide}),0,0.19,0);
  part(vaccineBottle,new THREE.BoxGeometry(0.045,0.13,0.015),
    std(0xc43a30,0.6),0,0.19,0.135);
  part(vaccineBottle,new THREE.BoxGeometry(0.13,0.045,0.015),
    std(0xc43a30,0.6),0,0.19,0.135);
  part(vaccineBottle,new THREE.CylinderGeometry(0.065,0.1,0.09,16),
    std(0xcfeef5,0.12,0.2,{transparent:true,opacity:0.45}),0,0.43,0);
  part(vaccineBottle,new THREE.CylinderGeometry(0.085,0.085,0.08,18),
    MAT.metal,0,0.51,0);
  vaccineGroup.add(vaccineBottle);
  /* syringe: glass barrel, glowing cyan liquid, plunger, needle */
  vaccineVial=new THREE.Group();
  var liquid=part(vaccineVial,new THREE.CylinderGeometry(0.085,0.085,0.34,20),
    std(0x35c8e8,0.2,0,{emissive:0x1a9ec4,emissiveIntensity:1.6}),0,0,0);
  var barrel=part(vaccineVial,new THREE.CylinderGeometry(0.11,0.11,0.44,20,1,true),
    std(0xcfeef5,0.08,0.2,{transparent:true,opacity:0.35,side:THREE.DoubleSide,depthWrite:false}),0,0,0);
  part(vaccineVial,new THREE.CylinderGeometry(0.05,0.09,0.09,16),MAT.metal,0,-0.26,0);
  var needle=part(vaccineVial,new THREE.ConeGeometry(0.016,0.3,10),MAT.metal,0,-0.45,0);
  needle.rotation.x=Math.PI;
  part(vaccineVial,new THREE.CylinderGeometry(0.19,0.19,0.035,20),MAT.metal,0,0.24,0);
  part(vaccineVial,new THREE.CylinderGeometry(0.035,0.035,0.2,12),MAT.metal,0,0.35,0);
  part(vaccineVial,new THREE.CylinderGeometry(0.12,0.12,0.045,18),
    std(0xe8f4f6,0.5),0,0.47,0);
  vaccineVial.scale.setScalar(1.5);
  vaccineVial.position.set(-0.2,1.02,0);
  vaccineVial.rotation.z=0.35;
  vaccineGroup.add(vaccineVial);
  vaccineLight=new THREE.PointLight(0x7fe8ff,0,7,1.7);
  vaccineLight.userData.dynamicLight=true;
  vaccineLight.position.y=1.0;
  vaccineGroup.add(vaccineLight);
  var label=makeLabel(0.62);vaccineLabel=label;
  label.userData.setText(t("キメラ解除のワクチン"),t("✦ 光っている"),"#c8f4ff");
  label.position.y=1.85;
  vaccineGroup.add(label);
  var vaccineSparkle=makeSparkle(0x9fefff,0.46);
  vaccineSparkle.position.set(0.42,1.3,0.1);
  vaccineSparkle.userData.baseY=1.3;
  vaccineGroup.add(vaccineSparkle);
  var vaccineSparkle2=makeSparkle(0xc8f4ff,0.32);
  vaccineSparkle2.position.set(-0.48,0.72,-0.08);
  vaccineSparkle2.userData.baseY=0.72;
  vaccineGroup.add(vaccineSparkle2);
  scene.add(vaccineGroup);
})();
/* The group itself never hides: it holds a PointLight, and hiding
   the group would drop the shader's light count and recompile
   every material. Only the meshes/label toggle; the light stays
   counted at intensity 0 while unavailable. */
var vaccineShown=null;
function setVaccineShown(show){
  if(!vaccineGroup||vaccineShown===show)return;
  vaccineShown=show;
  vaccineGroup.children.forEach(function(c){
    if(c!==vaccineLight)c.visible=show;
  });
  if(!show&&vaccineLight)vaccineLight.intensity=0;
}
setVaccineShown(false);
function vaccineAvailable(){
  return !!(typeof gameCleared!=="undefined"&&gameCleared&&!vaccineUsed&&ownsNare());
}
function updateVaccineVisibility(){
  setVaccineShown(vaccineAvailable());
}
function nearVaccine(){
  return vaccineAvailable()&&
    Math.hypot(player.x-VACCINE.x,player.z-VACCINE.z)<2.1;
}
function updateVaccine(dt,t){
  if(!vaccineGroup)return;
  /* sync visibility every frame: the prompt (nearVaccine) follows
     vaccineAvailable(), so the 3D item must follow the same flag on
     every path that flips it — boss clear, fusion, save load, use.
     (Regression: clearing 夜の総長 with なれのはて in hand showed
     only the prompt text, with no syringe in the room.) */
  var avail=vaccineAvailable();
  setVaccineShown(avail);
  if(!avail)return;
  vaccineVial.position.y=1.02+Math.sin(t*2.2)*0.07;
  vaccineVial.rotation.y=t*1.4;
  var pulse=0.65+Math.sin(t*3.4)*0.3;
  vaccineRing.material.opacity=pulse;
  var s=1+Math.sin(t*3.4)*0.12;
  vaccineRing.scale.set(s,s,s);
  vaccineBeam.material.opacity=0.13+Math.sin(t*2.6)*0.05;
  vaccineLight.intensity=7+Math.sin(t*3.4)*2.4;
}
function applyVaccineObjective(){
  if(!vaccineAvailable())return;
  objectiveOverride={kind:"vaccine",target:{x:VACCINE.x,z:VACCINE.z},
    hint:"ヒント：西の病室、最初に目覚めた部屋だよ。"};
  $("objectiveText").dataset.ja="最初の病室へ戻ってみよう ― 何かが光っている";
  $("objectiveText").textContent=t($("objectiveText").dataset.ja);
  pokeObjective(6);
}
function useVaccine(){
  if(!nearVaccine())return;
  var nare=null;
  party.forEach(function(m){
    if(m.partner&&m.species==="なれのはて")nare=m;
  });
  if(!nare)return;
  vaccineUsed=true;slimeRestored=true;
  if(nare.deployed)hideFromField(nare);
  /* transform in place: same hand slot, partner lock kept */
  scene.remove(nare.mesh);
  nare.species="アオスライム";nare.name="アオスライム";
  nare.baseSpecies="アオスライム";
  nare.traits=JSON.parse(JSON.stringify(SPECIES.slime.traits));
  nare.abilities=["speed"];nare.parents=null;nare.rarityText="相棒";
  nare.lineage=["アオスライム"];nare.depth=0;nare.restored=true;
  nare.location="hand";nare.deployed=false;nare.stunT=0;nare.cooldown=0;
  nare.mesh=buildMonsterMesh(nare.traits);
  nare.mesh.visible=false;scene.add(nare.mesh);
  var ringScale=monRange(nare)/8.0;
  nare.ring.scale.set(ringScale,ringScale,ringScale);
  nare.disc.scale.set(ringScale,ringScale,ringScale);
  setAllyLabel(nare);
  selectedId=nare.id;
  if(typeof dexSeen!=="undefined")dexSeen["アオスライム"]=true;
  if(typeof DEX!=="undefined")DEX["アオスライム"].desc=SLIME_DEX_RESTORED;
  updateVaccineVisibility();
  objectiveOverride=null;
  spawnBurst(VACCINE.x,0.9,VACCINE.z,0x9fefff,80,3.2);
  spawnRingEffect(VACCINE.x,VACCINE.z,0x9fefff,3);
  flickerT=Math.max(flickerT,1.6);
  SFX.pickup();setTimeout(function(){SFX.dawn()},450);
  refreshSelectedUI();pokeDock();
  autosave();
  showStory("キメラ解除のワクチン",[
    "最初の病室の床に、小さな注射器が落ちていた。\nラベルには「キメラ解除のワクチン」とある。\n……誰が、こんなものを。",
    "なれのはてが、うめいた。\n「……う、うぅ……」\n何を言っているかは、わからない。\nけれど、逃げようとはしなかった。",
    "針を刺すと、泥のような体が泡立ち、崩れ、\nやがて青く透き通った、見覚えのある形に戻っていった。",
    "「……ぷるん。」\nアオスライムが、こちらを見上げている。\n……何か、言いたいことがあるような顔で。"
  ],function(){
    showStory("モンスター図鑑 ― 更新",[
      tf("✦ {name}の図鑑説明が変わった。\n\n「{desc}」\n\n記録（📖）から、いつでも読み返せる。",
        {name:dispName("アオスライム"),desc:t(SLIME_DEX_RESTORED)})
    ],function(){
      state="playing";
      setStage(hiddenClear?14:11,false);
      toast("アオスライムが戻った。……でも、目を合わせてくれない。",4);
    });
  });
}

/* ================= PARTY / HAND DOCK / STANDBY =================
   Hand holds at most 3. Extra allies wait visibly in the culture room
   (nurse station) and can be swapped / fused there by talking to them. */
var MAX_HAND=3,MAX_DEPLOY=3;
var party=[],selectedId=null,nextMonId=1,fusionCount=0,fusionDone=false;
var fuseSel={a:null,b:null},swapSel={standby:null,hand:null};
var fuseAbSel=null,fuseAbKey="";
function handMons(){return party.filter(function(m){return m.location==="hand"})}
function standbyMons(){return party.filter(function(m){return m.location==="standby"})}
function leftPartner(){
  var found=null;
  party.forEach(function(m){if(m.partner&&m.leftParty)found=m});
  return found;
}
function handCapacity(){return slimeMode?1:MAX_HAND-(leftPartner()?1:0)}
function monById(id){for(var i=0;i<party.length;i++)if(party[i].id===id)return party[i];return null}
function selectedMon(){
  var m=monById(selectedId);
  if(m&&m.location==="hand")return m;
  return handMons()[0]||null;
}
function ownsSpecies(key){
  var name=SPECIES[key].name;
  return party.some(function(m){return m.species===name});
}
function uniqueAllyName(base){
  var name=base,n=1;
  while(party.some(function(m){return m.name===name})){n++;name=base+"・"+n}
  return name;
}
function isChimera(m){return !!m&&(m.depth||0)>0&&!BOSS_POWER[m.species]&&
  m.species!=="なれのはて"}
function chimeraRangeBonus(depth){return depth>=2?1.2:0.9}
function monRange(m){
  /* solo slime: wider than normal 4.4m, narrower than a chimera's */
  if(strongestPartner(m))return 9.2;
  if(soloPartner(m))return 5.3;
  return rangeForName(m.species,m.abilities)+
    (isChimera(m)?chimeraRangeBonus(m.depth):0);
}
function interceptRange(m){
  /* 駆けつけ翼: flies out beyond the safe circle to intercept */
  return effRange(m)+(m.abilities.indexOf("range")>=0?
    (strongestPartner(m)?1.9:1.5):0);
}
function mudSlowFactor(x,z,isBoss){
  for(var i=0;i<party.length;i++){
    var m=party[i];
    if(m.deployed&&!m.leftParty&&!m.resting&&!(m.stunT>0)&&
       m.abilities.indexOf("nare")>=0&&
       Math.hypot(x-m.homeX,z-m.homeZ)<=safeRange(m))
      return isBoss?0.86:0.7;
  }
  return 1;
}
/* anti-idle: wander too far from a deployed monster and it falls into
   休憩中 (resting) — no intercept, no safe zone, no ability, no recruit.
   Coming back near wakes it. Recall works from anywhere, resting or not. */
function restDistance(m){return Math.max(11,monRange(m)+5)}
var frameNo=0,actCache=null,actCacheFrame=-1,safeCacheFrame=-1,safeCache=false;
function deployedAbilities(){
  if(actCache&&actCacheFrame===frameNo)return actCache;
  var set={};
  party.forEach(function(m){
    if(m.deployed&&m.location==="hand"&&!(m.stunT>0)&&!m.resting)
      m.abilities.forEach(function(a){set[a]=true});
  });
  actCache=set;actCacheFrame=frameNo;
  return set;
}
function setAllyLabel(m){
  m.label.userData.setText(monDispName(m),m.location==="standby"?t("待機中"):"",
    m.location==="standby"?"#c8ffe0":"#d8ffe2");
}
function createAlly(name,speciesName,traits,abilities,parents,rarityText,location,lineage,depth,partner){
  var m={id:nextMonId++,name:name,species:speciesName,
    baseSpecies:speciesName==="キメラ"?name:speciesName,traits:traits,
    abilities:capAbilities(abilities),parents:parents||null,rarityText:rarityText||"",
    location:location||(handMons().length<MAX_HAND?"hand":"standby"),
    lineage:lineage||[speciesName],depth:depth||0,stunT:0,resting:false,partner:!!partner,
    deployed:false,x:0,z:0,homeX:0,homeZ:0,tx:0,tz:0,wanderT:0,
    cooldown:0,attackT:0,attackFrom:null,attackTo:null,phase:Math.random()*6,
    mesh:null,ring:null,label:null,light:null};
  m.mesh=buildMonsterMesh(traits);
  m.mesh.traverse(function(o){o.userData.noCull=true});
  m.baseScale=strongestPartner(m)?1.38:
    BOSS_POWER[speciesName]?BOSS_POWER[speciesName].scale:
    ((depth||0)>0&&speciesName!=="なれのはて"?1.15:1);
  m.mesh.scale.setScalar(m.baseScale);
  m.mesh.visible=false;scene.add(m.mesh);
  var range=monRange(m);
  m.ring=new THREE.Mesh(new THREE.RingGeometry(range-0.14,range,64),
    new THREE.MeshBasicMaterial({color:strongestPartner(m)?0x6fd3ff:0x8fe3ae,
      transparent:true,opacity:strongestPartner(m)?0.65:0.4,
      side:THREE.DoubleSide,depthWrite:false}));
  m.ring.rotation.x=-Math.PI/2;m.ring.position.y=0.035;m.ring.visible=false;
  m.ring.renderOrder=2;m.ring.userData.noCull=true;scene.add(m.ring);
  var disc=new THREE.Mesh(new THREE.CircleGeometry(range,48),
    new THREE.MeshBasicMaterial({color:strongestPartner(m)?0x4fc3ff:0x8fe3ae,
      transparent:true,opacity:strongestPartner(m)?0.16:0.09,
      side:THREE.DoubleSide,depthWrite:false}));
  disc.rotation.x=-Math.PI/2;disc.position.y=0.025;disc.renderOrder=1;
  m.disc=disc;disc.visible=false;disc.userData.noCull=true;scene.add(disc);
  m.label=makeLabel(0.5);
  m.label.visible=false;scene.add(m.label);
  m.marker=makeSparkle(0x9fe8b8,0.3);
  m.marker.visible=false;scene.add(m.marker);
  if(strongestPartner(m)){
    m.glow=makeSparkle(0x7fdcff,1.45);
    m.glow.visible=false;scene.add(m.glow);
  }
  setAllyLabel(m);
  m.light=null;
  if(abilities.indexOf("light")>=0||traits.lantern||strongestPartner(m))
    m.light=acquireAllyLight(strongestPartner(m)?0x6fd3ff:0xffd9a0,
      strongestPartner(m)?(abilities.indexOf("light")>=0?16:11):9);
  if(!m.light)m.light={intensity:0,position:new THREE.Vector3()};
  party.push(m);
  if(typeof dexSeen!=="undefined")dexSeen[m.baseSpecies]=true;
  if(typeof ownedSpecies!=="undefined")ownedSpecies[m.baseSpecies]=true;
  if(m.location==="standby")layoutStandby();
  return m;
}
function removeAlly(m){
  scene.remove(m.mesh);scene.remove(m.ring);scene.remove(m.disc);
  if(m.glow)scene.remove(m.glow);
  scene.remove(m.label);releaseAllyLight(m.light);
  if(m.marker){scene.remove(m.marker);
    var mi=examinableMarkers.indexOf(m.marker);
    if(mi>=0)examinableMarkers.splice(mi,1)}
  party=party.filter(function(p){return p.id!==m.id});
  if(fuseSel.a===m.id)fuseSel.a=null;
  if(fuseSel.b===m.id)fuseSel.b=null;
  if(swapSel.standby===m.id)swapSel.standby=null;
  if(swapSel.hand===m.id)swapSel.hand=null;
}
function resetParty(){
  party.slice().forEach(removeAlly);
  party=[];nextMonId=1;fusionCount=0;fusionDone=false;
  fuseSel={a:null,b:null};swapSel={standby:null,hand:null};
  var sp=SPECIES.slime;
  var starter=createAlly(sp.name,sp.name,JSON.parse(JSON.stringify(sp.traits)),
    strongestMode?capAbilities(strongestAbilities):spAbilities(sp),
    null,"相棒","hand",[sp.name],0,true);
  selectedId=starter.id;
  /* after the true end he accompanies you without a word: no fusion,
     no announcement — he is simply there in the hand on a fresh start */
  if(!slimeMode&&!hardMode&&typeof trueEndCleared!=="undefined"&&trueEndCleared){
    var nk=SPECIES.nokanshi;
    createAlly(nk.name,nk.name,JSON.parse(JSON.stringify(nk.traits)),
      BOSS_POWER[nk.name].abilities.slice(),null,"裏ボス","hand",[nk.name],0,false);
  }
  refreshSelectedUI();
}
/* standby spots: a loose gathering around the culture tank, inside the room */
function standbySpot(i){
  var cols=[-11.1,-9.85,-8.6,-7.35,-6.1,-4.85,-3.6],rows=[9.55,8.35,7.15],spots=[];
  rows.forEach(function(z){cols.forEach(function(x){
    if(Math.hypot(x-ALTAR.x,z-ALTAR.z)>1.45)spots.push([x,z]);
  })});
  var base=spots[i%spots.length],cycle=Math.floor(i/spots.length);
  return{x:clamp(base[0]+cycle*0.32,-11.4,-3.2),z:base[1]+(cycle%2)*0.3};
}
function layoutStandby(){
  standbyMons().forEach(function(m,i){
    var spot=standbySpot(i);
    m.deployed=false;m.attackT=0;m.resting=false;
    m.x=spot.x;m.z=spot.z;m.homeX=spot.x;m.homeZ=spot.z;m.tx=spot.x;m.tz=spot.z;
    m.mesh.visible=true;m.ring.visible=false;m.disc.visible=false;
    m.label.visible=true;setAllyLabel(m);
    m.mesh.position.set(m.x,0.05,m.z);
    m.mesh.rotation.y=Math.PI-(m.traits.body==="dog"?Math.PI/2:0);
    m.label.position.set(m.x,m.traits.body==="nurse"?2.15:1.25,m.z);
    m.light.position.set(m.x,1.05,m.z);
    m.light.intensity=m.traits.lantern?2.2:0;
  });
}
function updateStandby(dt,t){
  standbyMons().forEach(function(m){
    var bob=Math.abs(Math.sin(t*2.6+m.phase))*0.055;
    m.mesh.position.set(m.x,0.05+bob,m.z);
    var d=Math.hypot(player.x-m.x,player.z-m.z);
    var targetYaw=(d<6.5?Math.atan2(player.x-m.x,player.z-m.z):Math.PI)-
      (m.traits.body==="dog"?Math.PI/2:0);
    var dy=targetYaw-m.mesh.rotation.y;
    while(dy>Math.PI)dy-=Math.PI*2;while(dy<-Math.PI)dy+=Math.PI*2;
    m.mesh.rotation.y+=dy*Math.min(1,dt*4);
    m.label.position.set(m.x,(m.traits.body==="nurse"?2.15:1.25)+bob,m.z);
    m.light.position.set(m.x,1.05,m.z);
  });
}
function nearestStandby(maxDist){
  var best=null,bd=maxDist||2.3;
  standbyMons().forEach(function(m){
    var d=Math.hypot(player.x-m.x,player.z-m.z);
    if(d<bd){bd=d;best=m}
  });
  return best;
}
function hideFromField(m){
  if(m.leftParty)return; /* waiting at the exit: cannot be recalled */
  safeCacheFrame=-1;actCacheFrame=-1;
  m.deployed=false;m.attackT=0;m.resting=false;m.triple=null;
  if(m.mesh){m.mesh.scale.setScalar(m.baseScale||1);m.mesh.rotation.z=0}
  m.ring.visible=false;m.disc.visible=false;m.light.intensity=0;
  if(m.glow)m.glow.visible=false;
  if(m.location==="hand"){m.mesh.visible=false;m.label.visible=false}
}
function recallAll(){
  party.forEach(function(m){if(m.deployed&&!m.leftParty)hideFromField(m)});
  layoutStandby();
  refreshSelectedUI();
}
function deployedCount(){
  return party.filter(function(m){return m.deployed&&!m.leftParty}).length;
}
/* 全配置／全回収: one action puts every hand monster out at once,
   scattered around the front of the player (centre, then left/right);
   the next action recalls them all, from anywhere, resting or not.
   Partial states (the boss roar force-recalling only those inside its
   ring, a fresh recruit joining mid-deployment) deploy just the ones
   still in hand, so one press always completes the set. */
function deploySpotClear(x,z,placed,sep){
  if(z>30){ /* morgue */
    if(x<28.4||x>51.4||z<40.4||z>69.4)return false;
    if(z>64&&(x<42.4||x>45.6))return false;
  }else{
    if(x<-21.4||x>81.4||z<-13.4||z>13.4)return false;
    if(x>22&&x<28&&Math.abs(z)>2.4)return false; /* connecting corridor */
    if(x>76&&Math.abs(z)>2.4)return false; /* exit corridor */
  }
  if(Math.hypot(x-player.x,z-player.z)<0.62)return false;
  if(!losClear(player.x,player.z,x,z))return false;
  for(var i=0;i<colliders.length;i++){
    var b=colliders[i];
    if(x>b.x1-0.32&&x<b.x2+0.32&&z>b.z1-0.32&&z<b.z2+0.32)return false;
  }
  for(var j=0;j<placed.length;j++)
    if(Math.hypot(x-placed[j][0],z-placed[j][1])<sep)return false;
  return true;
}
function findDeploySpot(fwd,lat,placed){
  var fx=-Math.sin(player.yaw),fz=-Math.cos(player.yaw);
  var rx=Math.cos(player.yaw),rz=-Math.sin(player.yaw);
  var baseAng=Math.atan2(lat,fwd),baseDist=Math.hypot(fwd,lat);
  var cands=[[baseAng,baseDist]];
  [0.28,-0.28,0.55,-0.55].forEach(function(o){cands.push([baseAng+o,baseDist])});
  [0.84,0.68].forEach(function(sc){
    [0,0.3,-0.3,0.6,-0.6,0.9,-0.9].forEach(function(o){
      cands.push([baseAng+o,Math.max(0.85,baseDist*sc)]);
    });
  });
  [0,0.45,-0.45,0.9,-0.9,1.35,-1.35].forEach(function(o){cands.push([o,0.85])});
  var seps=[0.85,0.62,0.45,0];
  for(var si=0;si<seps.length;si++){
    for(var ci=0;ci<cands.length;ci++){
      var ang=cands[ci][0],dist=cands[ci][1];
      var x=player.x+fx*Math.cos(ang)*dist+rx*Math.sin(ang)*dist;
      var z=player.z+fz*Math.cos(ang)*dist+rz*Math.sin(ang)*dist;
      if(deploySpotClear(x,z,placed,seps[si]))return{x:x,z:z};
    }
  }
  return null;
}
function placeMon(m,px,pz){
  safeCacheFrame=-1;actCacheFrame=-1;
  if(typeof boss!=="undefined"&&boss.active){
    boss.campT=0;boss.campWarned=false;boss.orbitT=0;boss.orbitWarned=false;
    boss.campX=player.x;boss.campZ=player.z;
    boss.orbitX=player.x;boss.orbitZ=player.z;
  }
  m.deployed=true;m.resting=false;
  if(!boss.active){m.crack=0;m._crackWarn=0} /* boss fight: crack persists */
  m.homeX=px;m.homeZ=pz;m.x=px;m.z=pz;m.tx=px;m.tz=pz;
  m.wanderT=rand(1,3);m.attackT=0;m.mesh.scale.setScalar(m.baseScale||1);m.mesh.rotation.z=0;
  m.mesh.visible=true;m.ring.visible=true;m.disc.visible=true;m.label.visible=true;
  setAllyLabel(m);
  m.ring.position.x=px;m.ring.position.z=pz;
  m.disc.position.x=px;m.disc.position.z=pz;
  m.mesh.position.set(px,0.12,pz);
  spawnRingEffect(px,pz,0x8fe3ae,1.6);
  if(strongestPartner(m)){
    spawnRingEffect(px,pz,0x6fd3ff,monRange(m));
    spawnBurst(px,0.9,pz,0x7fdcff,42,2.6);
    if(m.glow){m.glow.visible=true;m.glow.position.set(px,1.15,pz)}
    partnerSay(["ぼくが、まもるから","だいじょうぶ、ぼくがいるよ",
      "へいきだよ、まかせて","こわくない、そばにいて"],true);
  }
}
function deployAll(){
  var hand=handMons();
  var targets=hand.filter(function(m){return !m.deployed&&!(m.curseT>0)});
  if(!targets.length)return false;
  /* front-centre first, then scattered left and right */
  var patterns=targets.length===1?[[1.65,0]]:
    targets.length===2?[[1.55,-0.82],[1.55,0.82]]:
    [[1.85,0],[1.32,-1.08],[1.32,1.08]];
  var placed=[];
  hand.forEach(function(m){if(m.deployed)placed.push([m.homeX,m.homeZ])});
  standbyMons().forEach(function(m){placed.push([m.x,m.z])});
  var done=0;
  targets.forEach(function(m,i){
    var spot=findDeploySpot(patterns[i][0],patterns[i][1],placed);
    if(!spot)return; /* no clear ground for this one; it stays in hand */
    placed.push([spot.x,spot.z]);
    placeMon(m,spot.x,spot.z);
    done++;
  });
  if(!done){
    toast("ここには置けない。少し下がるか、向きを変えてみて。",2.4);
    tone(220,0.25,"sine",0.06,180);
    return false;
  }
  SFX.deploy();
  $("btnDeploy").classList.remove("tutorialPulse");
  pokeDock();
  toast(done<targets.length?"配置した。置けない子は手元にいる。":"全員配置した。",2.2);
  refreshSelectedUI();
  return true;
}
function recallAllHand(){
  var out=handMons().filter(function(m){return m.deployed});
  if(!out.length)return false;
  out.forEach(function(m){
    spawnRingEffect(m.x,m.z,0xbfd4cc,1.1);
    hideFromField(m);
  });
  SFX.recall();
  startDeployLock(out); /* curse: each recalled monster waits 3s */
  pokeDock();
  toast("全員回収した。",1.6);
  refreshSelectedUI();
  return true;
}
function toggleDeploy(){
  if(state!=="playing")return;
  if(player.hiding){toast("ロッカーの中では配置できない。",1.8);return}
  var hand=handMons();
  if(!hand.length){
    if(leftPartner())
      toast("アオスライムは離脱中。出口前で待っている。回収も再配置もできない。",3);
    pokeDock();return;
  }
  initAudio();
  if(hand.some(function(m){return !m.deployed})){
    if(!hand.some(function(m){return !m.deployed&&!(m.curseT>0)})){
      SFX.clunk();pokeDock();return; /* all cursed: black dock says it */
    }
    deployAll();
  }else recallAllHand();
}
function selectSlot(i){
  if(leftPartner()){
    if(i===0){
      toast("アオスライムは離脱中。出口前で待っている。回収も再配置もできない。",3);
      pokeDock();return;
    }
    i--;
  }
  var m=handMons()[i];if(!m)return;
  if(selectedId!==m.id){selectedId=m.id;SFX.pickup()}
  refreshSelectedUI();
  pokeDock(); /* keyboard select only; detail is long-press only */
}
function cycleMon(){
  var hand=handMons();if(!hand.length)return;
  var idx=hand.indexOf(selectedMon());
  var next=hand[(idx+1)%hand.length];
  selectedId=next.id;SFX.pickup();
  toast(tf("選択中：{name}{state}　能力「{abilities}」",
    {name:monDispName(next),
     state:t(next.deployed?(next.resting?"（休憩中）":"（配置中）"):"（手元）"),
     abilities:capAbilities(next.abilities).map(abName).join("・")}),1.8);
  refreshSelectedUI();pokeDock();
}
/* dock tap toggles that one monster only; the dedicated button
   (and Q) deploy/recall everyone. Long-press shows the ability
   detail only while held (release or × closes it) */
function toggleOne(m){
  if(state!=="playing"||!m||m.leftParty)return;
  initAudio();
  if(m.deployed){
    spawnRingEffect(m.x,m.z,0xbfd4cc,1.1);
    hideFromField(m);
    SFX.recall();
    startDeployLock([m]); /* curse hits just this monster */
    toast(tf("{name}を回収した。",{name:monDispName(m)}),1.6);
  }else{
    if(player.hiding){toast("ロッカーの中では配置できない。",1.8);return}
    if(m.curseT>0){SFX.clunk();pokeDock();return}
    var hand=handMons(),idx=hand.indexOf(m);
    var patterns=[[1.85,0],[1.32,-1.08],[1.32,1.08]];
    var pat=hand.length===1?[1.65,0]:patterns[Math.max(0,idx)]||[1.65,0];
    var placed=[];
    hand.forEach(function(o){if(o.deployed)placed.push([o.homeX,o.homeZ])});
    standbyMons().forEach(function(o){placed.push([o.x,o.z])});
    var spot=findDeploySpot(pat[0],pat[1],placed);
    if(!spot){
      toast("ここには置けない。少し下がるか、向きを変えてみて。",2.4);
      tone(220,0.25,"sine",0.06,180);
      return;
    }
    placeMon(m,spot.x,spot.z);
    SFX.deploy();
    $("btnDeploy").classList.remove("tutorialPulse");
    toast(tf("{name}を配置した。",{name:monDispName(m)}),1.8);
  }
  refreshSelectedUI();
  pokeDock();
}
function slotTarget(i){
  if(leftPartner()){
    if(i===0)return{left:leftPartner()};
    i--;
  }
  return{mon:handMons()[i]||null};
}
function tapSlot(i){
  var r=slotTarget(i);
  if(r.left){
    toast("アオスライムは離脱中。出口前で待っている。回収も再配置もできない。",3);
    pokeDock();return;
  }
  if(!r.mon)return;
  selectedId=r.mon.id;
  toggleOne(r.mon);
}
function longPressSlot(i){
  var r=slotTarget(i);
  if(r.left){
    var body=$("selectedDetailBody");
    if(body)body.innerHTML=
      '<div class="selDetailHead"><b>'+esc(dispName("アオスライム"))+'</b><span>'+esc(t("離脱中・出口前で待機"))+'</span></div>'+
      '<div class="detailFull"><div class="abLine">'+esc(t("手持ちから外れて、一人で出口へ向かった。回収も再配置もできない。出口前で合流しよう。"))+'</div></div>';
    showDetailPanel(true);pokeDock();return;
  }
  var m=r.mon;if(!m)return;
  selectedId=m.id;refreshSelectedUI();
  showDetailPanel(true);pokeDock();
}
function updateCurseFill(){
  var hand=handMons(),left=leftPartner();
  var display=left?[left].concat(hand):hand;
  document.querySelectorAll(".handSlot").forEach(function(slot,i){
    var m=display[i],fill=slot.querySelector(".curseFill");
    if(!fill)return;
    var k=m&&m.curseT>0?clamp(m.curseT/curseLockSec(),0,1):0;
    fill.style.height=(k*100).toFixed(1)+"%";
    slot.classList.toggle("cursed",k>0);
    var crackEl=slot.querySelector(".crackFill");
    if(crackEl){
      var ck=m&&m.deployed?(m.crack||0):0;
      crackEl.style.width=(ck*100).toFixed(0)+"%";
      slot.classList.toggle("cracking",ck>=0.38);
    }
    slot.classList.toggle("attacking",
      !!(m&&(m.attackT>0||m.triple)));
    var stateEl=slot.querySelector(".slotState");
    if(stateEl&&k>0){
      var txt=tf("🖤あと{s}秒",{s:Math.ceil(m.curseT)});
      if(stateEl.textContent!==txt)stateEl.textContent=txt;
    }
  });
}
function refreshSelectedUI(){
  var hand=handMons(),sel=selectedMon(),left=leftPartner();
  if(sel)selectedId=sel.id;
  var display=left?[left].concat(hand):hand;
  var slots=document.querySelectorAll(".handSlot");
  slots.forEach(function(slot,i){
    var m=display[i];
    slot.classList.toggle("sel",!!m&&!m.leftParty&&m.id===selectedId);
    slot.classList.toggle("deployed",!!m&&m.deployed&&!m.leftParty&&!m.resting);
    slot.classList.toggle("resting",!!m&&m.deployed&&!!m.resting&&!m.leftParty);
    slot.classList.toggle("left",!!m&&!!m.leftParty);
    slot.classList.toggle("empty",!m);
    var nameEl=slot.querySelector(".slotName"),
        abilEl=slot.querySelector(".slotAbil"),
        stateEl=slot.querySelector(".slotState"),
        cv=slot.querySelector("canvas");
    if(m&&m.leftParty){
      nameEl.textContent=monDispName(m);
      abilEl.textContent=t("離脱中・出口で待機");
      stateEl.textContent=t("離脱中");
      slot.setAttribute("aria-label",
        tf("{n}枠目 {name} 離脱中 出口前で待機",{n:i+1,name:monDispName(m)}));
      slot.title=tf("{name}は離脱中。出口前で待っている。回収も再配置もできない。",
        {name:monDispName(m)});
      if(cv.dataset.monId!==iconKey(m)+":left"){
        cv.dataset.monId=iconKey(m)+":left";
        drawPreview(cv,iconTraits(m));
      }
    }else if(m){
      nameEl.textContent=monDispName(m);
      abilEl.textContent=capAbilities(m.abilities).map(abShort).join(" ")+
        (m.cooldown>0.2?" …":"");
      stateEl.textContent=t(m.curseT>0?"🖤呪い":
        m.deployed&&m.resting?"💤 休憩":
        m.partner?(m.deployed?"🔒▲ 配置":"🔒● 手元"):(m.deployed?"▲ 配置":"● 手元"));
      slot.setAttribute("aria-label",
        tf("{n}枠目 {name}{state}",{n:i+1,name:monDispName(m),
          state:t(m.deployed?(m.resting?" 休憩中 近づくと配置中に復帰":" 配置中"):" 手元")}));
      slot.title=monDispName(m)+"："+m.abilities.map(function(a){
        return tf("「{name}」",{name:abName(a)})+abDesc(a)}).join("／");
      if(cv.dataset.monId!==iconKey(m)){
        cv.dataset.monId=iconKey(m);
        drawPreview(cv,iconTraits(m));
      }
    }else{
      nameEl.textContent=t("空き");
      abilEl.textContent=tf("手持ち {a}/{b}",{a:hand.length,b:handCapacity()});
      stateEl.textContent="";
      slot.setAttribute("aria-label",tf("{n}枠目 空き",{n:i+1}));
      if(cv.dataset.monId!==""){
        cv.dataset.monId="";
        cv.getContext("2d").clearRect(0,0,cv.width,cv.height);
      }
    }
  });
  var detail=$("selectedDetailBody");
  if(detail){
    var detailHtml=(!sel&&left)?
      '<div class="selDetailHead"><b>'+esc(dispName("アオスライム"))+'</b><span>'+esc(t("離脱中・出口前で待機"))+'</span></div>'+
      '<div class="detailFull"><div class="abLine">'+esc(t("手持ちから外れて、一人で出口へ向かった。回収も再配置もできない。出口前で合流しよう。"))+'</div></div>'+
      '<div class="detailMini">'+esc(t("離脱中・出口前で待機"))+'</div>':
      sel?
      '<div class="selDetailHead"><b>'+esc(monDispName(sel))+"</b><span>"+
        esc(t(sel.deployed&&sel.resting?"💤休憩中・迎撃も能力も停止中（近づくと復帰・回収は可能）":
         sel.deployed?"配置中・能力発動中":"手元・配置すると能力が発動"))+"</span></div>"+
        '<div class="detailFull">'+abilityLinesHtml(sel.abilities)+
        rangeLineHtml(monRange(sel))+"</div>"+
        '<div class="detailMini">'+esc(capAbilities(sel.abilities).map(abShort).join("　")+
        tf("　安全地帯 半径{r}m",{r:monRange(sel).toFixed(1)}))+"</div>":"";
    if(detail._html!==detailHtml){detail._html=detailHtml;detail.innerHTML=detailHtml}
  }
  var btn=$("btnDeploy");
  var anyInHand=hand.some(function(m){return !m.deployed});
  btn.textContent=t(hand.length&&!anyInHand?"全員回収":"全員配置");
  btn.classList.toggle("recall",hand.length>0&&!anyInHand);
  btn.disabled=!hand.length;
  btn.setAttribute("aria-label",btn.textContent);
  var standby=standbyMons(),chip=$("standbyChip");
  chip.textContent=tf("🧪 培養槽で待機中 {n}体",{n:standby.length});
  chip.classList.toggle("hidden",standby.length===0);
  var act=deployedAbilities(),html="";
  Object.keys(act).forEach(function(a){
    html+='<div class="abChip" title="'+esc(abDesc(a))+'">✦ '+esc(abName(a))+
      "　"+esc(abShort(a))+"</div>";
  });
  var abBar=$("abilityBar");
  if(abBar._html!==html){abBar._html=html;abBar.innerHTML=html}
  var warn=$("warnIcon");
  var portrait=window.innerHeight>=window.innerWidth;
  /* left-side warning rides with the top-edge HUD: no safe-area
     top inset (that strip is only reserved at the top-right) */
  warn.style.top=((portrait&&window.innerWidth<=760?126:62)+
    Object.keys(act).length*32)+"px";
  measureDockHeight();
}

/* ---- effects: expanding rings + particle bursts ---- */
var effects=[];
function spawnRingEffect(x,z,color,maxR){
  var mesh=new THREE.Mesh(new THREE.RingGeometry(0.86,1,48),
    new THREE.MeshBasicMaterial({color:color,transparent:true,opacity:0.85,
      side:THREE.DoubleSide,depthWrite:false}));
  mesh.rotation.x=-Math.PI/2;mesh.position.set(x,0.06,z);mesh.renderOrder=3;
  scene.add(mesh);
  effects.push({kind:"ring",mesh:mesh,t:0,dur:0.65,maxR:maxR||2});
}
function spawnBurst(x,y,z,color,n,speed){
  n=n||42;speed=speed||2.4;
  var pos=new Float32Array(n*3),vel=[];
  for(var i=0;i<n;i++){
    pos[i*3]=x;pos[i*3+1]=y;pos[i*3+2]=z;
    var a=Math.random()*Math.PI*2,e=rand(-0.4,1);
    vel.push([Math.cos(a)*speed*rand(0.3,1),e*speed*0.8,Math.sin(a)*speed*rand(0.3,1)]);
  }
  var geo=new THREE.BufferGeometry();
  geo.setAttribute("position",new THREE.BufferAttribute(pos,3));
  var pts=new THREE.Points(geo,new THREE.PointsMaterial({size:0.11,map:softTex,
    color:color,transparent:true,opacity:0.95,depthWrite:false,
    blending:THREE.AdditiveBlending}));
  pts.renderOrder=4;scene.add(pts);
  effects.push({kind:"burst",mesh:pts,vel:vel,t:0,dur:0.85});
}
function updateEffects(dt){
  for(var i=effects.length-1;i>=0;i--){
    var e=effects[i];e.t+=dt;
    var k=e.t/e.dur;
    if(k>=1){
      scene.remove(e.mesh);
      if(e.mesh.geometry)e.mesh.geometry.dispose();
      if(e.mesh.material)e.mesh.material.dispose();
      effects.splice(i,1);continue;
    }
    if(e.kind==="ring"){
      var s=0.3+k*e.maxR;
      e.mesh.scale.set(s,s,s);
      e.mesh.material.opacity=0.85*(1-k);
    }else{
      var pos=e.mesh.geometry.attributes.position;
      for(var j=0;j<e.vel.length;j++){
        e.vel[j][1]-=3.2*dt;
        pos.setXYZ(j,pos.getX(j)+e.vel[j][0]*dt,
          Math.max(0.04,pos.getY(j)+e.vel[j][1]*dt),
          pos.getZ(j)+e.vel[j][2]*dt);
      }
      pos.needsUpdate=true;
      e.mesh.material.opacity=0.95*(1-k);
    }
  }
}

/* ================= ENEMIES (individuals: respawn + recruit after 3) ================= */
var ENEMY_DEFS=[
 {key:"bandage",stage:0,floor:1,speedMul:0.8,sightMul:0.72,scale:1.75,
  spawns:[[-12,0],[-2,0],[-17,-7],[-7,7]]},
 {key:"lantern",stage:1,floor:1,speedMul:0.88,sightMul:0.85,scale:1.7,
  spawns:[[8,0],[12,7],[3,-7],[-2,0]]},
 {key:"nurse",stage:2,floor:1,speedMul:1.0,sightMul:1.0,scale:1.18,
  spawns:[[17,0],[12,0],[15,-7],[3,0]]},
 {key:"dog",stage:2,floor:1,speedMul:1.06,sightMul:0.9,scale:1.55,
  spawns:[[-7,-7],[12,7],[19,0],[3,7]]},
 {key:"eyeball",stage:3,floor:1,speedMul:0.92,sightMul:1.12,scale:1.7,
  spawns:[[15,-7],[8,0],[3,-7],[19,0]]},
 {key:"bat",stage:3,floor:1,speedMul:1.1,sightMul:0.85,scale:1.6,
  spawns:[[12,7],[16,0],[-7,7],[8,0]]},
 {key:"bat",stage:2,floor:1,speedMul:0.95,sightMul:0.8,scale:1.55,
  spawns:[[12,9],[-7,-9],[3,-7],[19,0]]},
 {key:"dog",stage:3,floor:1,speedMul:0.92,sightMul:0.85,scale:1.5,
  spawns:[[-12,0],[3,7],[15,-7],[8,0]]},
 /* 手術エリア */
 {key:"stitch",stage:6,floor:2,speedMul:0.95,sightMul:0.9,scale:1.75,
  spawns:[[34,0],[40,-8],[46,8],[32,8]]},
 {key:"monitor",stage:6,floor:2,speedMul:0.9,sightMul:1.15,scale:1.7,
  spawns:[[44,0],[34,-8],[48,-8],[38,8]]},
 {key:"anesthesia",stage:6,floor:2,speedMul:1.02,sightMul:0.95,scale:1.65,
  spawns:[[38,0],[46,-8],[32,-8],[44,8]]},
 {key:"nurse",stage:6,floor:2,speedMul:1.05,sightMul:1.05,scale:1.18,
  spawns:[[48,0],[40,8],[34,8],[46,-8]]},
 {key:"bat",stage:6,floor:2,speedMul:1.12,sightMul:0.9,scale:1.6,
  spawns:[[36,0],[44,-8],[32,8],[48,8]]},
 {key:"anesthesia",stage:6,floor:2,speedMul:0.9,sightMul:0.85,scale:1.6,
  spawns:[[32,-8],[48,-8],[40,8],[36,0]]},
 /* 院長室エリア */
 {key:"monitor",stage:9,floor:3,speedMul:0.95,sightMul:1.2,scale:1.7,
  spawns:[[56,0],[66,-6],[56,-8],[70,6]]},
 {key:"stitch",stage:9,floor:3,speedMul:1.0,sightMul:0.95,scale:1.8,
  spawns:[[58,8],[68,0],[56,8],[64,-7]]},
 {key:"anesthesia",stage:9,floor:3,speedMul:1.08,sightMul:1.0,scale:1.65,
  spawns:[[56,-8],[70,-6],[58,0],[66,7]]},
 {key:"eyeball",stage:9,floor:3,speedMul:0.98,sightMul:1.18,scale:1.7,
  spawns:[[64,6],[56,8],[72,-5],[58,-8]]},
 {key:"dog",stage:9,floor:3,speedMul:0.95,sightMul:0.9,scale:1.55,
  spawns:[[56,-8],[66,6],[58,8],[70,-6]]},
 /* 地下・霊安室: strongest floor */
 {key:"stitch",stage:12,floor:4,speedMul:1.12,sightMul:1.1,scale:1.85,
  spawns:[[44,46],[40,58],[48,52],[36,52]]},
 {key:"monitor",stage:12,floor:4,speedMul:1.05,sightMul:1.3,scale:1.75,
  spawns:[[46,58],[38,46],[49,46],[42,52]]},
 {key:"anesthesia",stage:12,floor:4,speedMul:1.18,sightMul:1.1,scale:1.7,
  spawns:[[42,58],[48,46],[36,58],[45,52]]},
 {key:"nurse",stage:12,floor:4,speedMul:1.15,sightMul:1.2,scale:1.22,
  spawns:[[49,52],[40,46],[44,59],[37,52]]},
 {key:"eyeball",stage:12,floor:4,speedMul:0.95,sightMul:1.1,scale:1.7,
  spawns:[[44,46],[48,58],[40,52],[46,46]]}
];
var WANDER_FLOORS={
 1:[[-19,0],[-7,0],[3,0],[12,0],[19,0],[-7,7],[12,7],[-7,-7],[3,-7],[15,-7]],
 2:[[31,0],[36,0],[42,0],[48,0],[34,8],[42,8],[48,8],[34,-8],[42,-8],[48,-8]],
 3:[[55,0],[58,0],[64,0],[70,0],[56,8],[56,-8],[66,6],[66,-6],[72,4],[72,-4]],
 4:[[38,52],[43,52],[48,52],[40,46],[40,58],[46,46],[46,58],[36,52]]
};
var enemies=[];
function buildEnemyMesh(def){
  var sp=SPECIES[def.key];
  var mesh=buildMonsterMesh(sp.traits);
  mesh.scale.setScalar(def.scale);
  // clone materials so each enemy can fade independently; darken for menace
  mesh.traverse(function(o){
    if(o.isMesh){
      o.material=o.material.clone();
      o.material.transparent=true;
      if(o.material.color&&def.key!=="nurse")
        o.material.color.multiplyScalar(0.72);
      if(o.material.emissive&&def.key!=="lantern")
        o.material.emissiveIntensity=(o.material.emissiveIntensity||0)*0.7;
    }
  });
  if(def.key!=="nurse"){
    // glowing red eyes to read as a threat
    var eyeY=sp.traits.body==="dog"?0.62:0.58;
    [-0.13,0.13].forEach(function(dx){
      var eye=new THREE.Mesh(new THREE.SphereGeometry(0.035,10,8),
        new THREE.MeshBasicMaterial({color:0xff3b2e,transparent:true}));
      var faceDir=sp.traits.body==="dog";
      eye.position.set(faceDir?0.58:dx,eyeY+0.02,faceDir?dx:0.34);
      mesh.add(eye);
    });
  }
  return mesh;
}
ENEMY_DEFS.forEach(function(def){
  var sp=SPECIES[def.key];
  var mesh=buildEnemyMesh(def);
  mesh.visible=false;scene.add(mesh);
  var label=makeLabel(0.8);
  label.visible=false;scene.add(label);
  var e={def:def,key:def.key,name:sp.name,mesh:mesh,label:label,
    active:false,recruited:false,x:0,z:0,yaw:0,mode:"wander",appearing:false,
    wp:null,path:[],repath:0,loseTimer:0,seenAt:-99,respawnT:0,
    fade:0,fading:0,phase:Math.random()*6,whisperT:rand(5,12),pendingChoice:false};
  enemies.push(e);
  updateEnemyLabel(e);
});
function updateEnemyLabel(e){
  var r=SPECIES[e.key].rarity;
  var line2=r?(r.mark+(r.label==="レア"||r.label==="とてもレア"?" "+t(r.label):"")):"";
  e.label.userData.setText(dispName(e.name),line2,"#f2d8c8");
}
function setEnemyOpacity(e,op){
  e.mesh.traverse(function(o){
    if(o.isMesh&&o.material)o.material.opacity=
      (o.material.userData.baseOp===undefined?
        (o.material.userData.baseOp=o.material.opacity):o.material.userData.baseOp)*op;
  });
  e.label.material.opacity=op;
}
function pickSpawn(e){
  var best=null,bestScore=-1;
  var candidates=e.def.spawns.concat(WANDER_FLOORS[e.def.floor||1]);
  candidates.forEach(function(p){
    var d=Math.hypot(player.x-p[0],player.z-p[1]);
    var dAlt=Math.hypot(ALTAR.x-p[0],ALTAR.z-p[1]);
    if(dAlt<SAFE_R+1)return;
    var score=Math.min(d,20)+Math.random()*7;
    if(d>11&&score>bestScore){bestScore=score;best=p}
  });
  if(!best)best=e.def.spawns[0];
  return best;
}
function activateEnemy(e,atSpawn){
  var p=atSpawn||pickSpawn(e);
  e.x=p[0];e.z=p[1];e.yaw=rand(0,Math.PI*2);
  e.active=true;e.mode="wander";e.wp=null;e.path=[];e.loseTimer=0;e.appearing=false;
  e.fading=1;e.fade=0;e.mesh.visible=true;e.label.visible=true;
  setEnemyOpacity(e,0);
}
var lastFarBanishToast=0;
function banishEnemy(e,byMon){
  if(typeof defeatedSpecies!=="undefined")defeatedSpecies[SPECIES[e.key].name]=true;
  e.fading=-1;e.fade=1;e.mode="wander";e.path=[];
  SFX.banish();
  spawnBurst(e.x,1.1,e.z,0xbfe8ff,46,2.6);
  spawnRingEffect(e.x,e.z,0xbfe8ff,2.4);
  /* probability recruit — but only if the player witnessed the banish
     from near the deployed monster (inside its safe zone or just
     outside). Too far away (or the monster resting) means no lottery
     at all, auto-recruit included: idle farming earns nothing.
     A species you already own never asks again either. */
  var witnessed=byMon?
    Math.hypot(player.x-byMon.homeX,player.z-byMon.homeZ)<=monRange(byMon)+1.5:
    Math.hypot(player.x-e.x,player.z-e.z)<=6;
  if(!slimeMode&&!ownsSpecies(e.key)&&witnessed&&!(byMon&&byMon.resting)&&
     Math.random()<((SPECIES[e.key].rarity||{}).chance||0.3)){
    e.pendingChoice=true;
  }else if(!slimeMode&&!ownsSpecies(e.key)&&!witnessed){
    if(Date.now()-lastFarBanishToast>9000){
      lastFarBanishToast=Date.now();
      toast("離れすぎていて、仲間にはならなかった。",2.6);
    }
  }else{
    toast(tf("{name} はすーっと消えた……どこかでまた現れる。",{name:dispName(e.name)}),3);
  }
}
var nearCacheFrame=-1,nearCache=null,nearCacheDist=999;
function nearestEnemy(maxDist){
  if(nearCacheFrame!==frameNo){
    nearCacheFrame=frameNo;nearCache=null;nearCacheDist=999;
    enemies.forEach(function(e){
      if(!e.active||e.fading<0||e.appearing||e.pendingChoice)return;
      var d=Math.hypot(player.x-e.x,player.z-e.z);
      if(d<nearCacheDist){nearCacheDist=d;nearCache=e}
    });
  }
  return nearCacheDist<(maxDist||999)?nearCache:null;
}


/* ================= BOSS: 夜の院長 =================
   Fought only through deployed monsters' intercepts. Roars stun deployed
   monsters (safe zone drops), charges target deploy positions, minions
   are summoned, and later phases speed up and darken the lights. */
var bossDark=false,shakeT=0,nareVoiceT=14;
var catchGraceT=0; /* after a safe zone is knocked out, no instant catch */
function grantCatchGrace(sec){catchGraceT=Math.max(catchGraceT,sec)}
function stunDeployed(m,sec){
  if(strongestPartner(m))return false; /* stun immunity */
  if(!m.deployed||m.resting)return false;
  safeCacheFrame=-1;actCacheFrame=-1;
  var wasInside=Math.hypot(player.x-m.homeX,player.z-m.homeZ)<=monRange(m);
  var wasSafe=playerSafe();
  m.stunT=Math.max(m.stunT||0,sec);
  /* display = judgement: the green circle vanishes the instant it stops
     protecting you, it never lingers as a faint grey ring */
  m.ring.visible=false;m.disc.visible=false;
  m._stunShown=true;
  m.label.userData.setText(monDispName(m),t("怯んでいる…"),"#ffd9a0");
  if(wasSafe&&wasInside&&!playerSafe())grantCatchGrace(3);
  return true;
}
/* Bosses share one body of mechanics; each kind adds its own twist:
   director = roar force-recall in a ring, surgeon = curse (3s redeploy
   lock after any recall, dock blackens), socho = both, nokanshi =
   safe zones shrink + spirits pour out of the fridge doors.
   Entering a culture room mid-fight makes any boss vanish; it respawns
   at full HP when you head back in. */
var BOSS_KINDS={
 director:{name:"夜の院長",species:"boss",hp:16,stage:4,approach:4,scale:1.5,
   speed:[2.05,2.5,2.95],spawn:[19.6,0],roar:true,pressure:"roar",curse:false,
   bounds:[-21.3,21.3,-13.3,13.3],
   summonKeys:["bandage","lantern","dog","bat"],
   summonSpots:[[11,0],[12,8],[15,-8],[20.5,1.8],[10.8,1.8],[18,-8]]},
 surgeon:{name:"夜の執刀医",species:"surgeon",hp:17,stage:7,approach:6,scale:1.45,
   speed:[2.2,2.65,3.05],spawn:[50.3,0],roar:false,pressure:"scalpel",curse:true,
   bounds:[28.5,51.4,-13.3,13.3],
   summonKeys:["stitch","monitor","anesthesia"],
   summonSpots:[[34,0],[40,-8],[46,8],[32,8],[48,-8]]},
 socho:{name:"夜の総長",species:"socho",hp:21,stage:10,approach:9,scale:1.6,
   speed:[2.3,2.75,3.15],spawn:[69.5,0],roar:true,pressure:"roar",curse:true,
   bounds:[52.5,75.4,-9.4,9.4],
   summonKeys:["stitch","monitor","anesthesia","bat","dog"],
   summonSpots:[[62,6],[62,-6],[66,0],[56,0],[70,6],[70,-6]]},
 nokanshi:{name:"夜の納棺師",species:"nokanshi",hp:25,stage:13,approach:12,scale:1.65,
   speed:[2.45,2.9,3.3],spawn:[48.5,52],roar:false,pressure:"coffin",curse:false,fridge:true,
   bounds:[28.5,51.4,40.5,63.4],
   summonKeys:["stitch","monitor","anesthesia","nurse"],
   summonSpots:[[50.4,44.5],[50.4,52],[50.4,59.5]]}
};
function bossCfg(){return BOSS_KINDS[boss.kind]}
function curseActive(){
  if(!boss.active||!bossCfg().curse)return false;
  if(boss.kind==="surgeon")return player.x>28&&player.x<52;
  if(boss.kind==="socho")return player.x>52&&player.x<76;
  return false;
}
var lastCurseSubAt=-99;
function curseLockSec(){
  /* solo: the only monster being locked is harsher, so it is shorter;
     the socho layers curse on roar, so its party lock is shorter too */
  if(slimeMode)return 2;
  return boss.kind==="socho"?3.2:3.5;
}
/* redeploy lock: the curse bosses lock any recall in their area;
   forceSec is for the director's roar / a broken safe zone, which
   lock the recalled monsters even without a curse */
function startDeployLock(list,forceSec){
  if(!curseActive()&&!forceSec)return;
  var hit=false,sec=forceSec||curseLockSec();
  (list||handMons()).forEach(function(m){
    if(strongestPartner(m)){ /* curse immunity */
      partnerSay(["呪いなんて、へいきだよ","ぼくが、まもるから",
        "だいじょうぶ、動けるよ"],true);
      return;
    }
    if(!m.deployed){
      var lockSec=m.abilities.indexOf("range")>=0?sec*0.55:sec;
      m.curseT=Math.max(m.curseT||0,lockSec);hit=true}
  });
  if(hit&&elapsed-lastCurseSubAt>20){
    lastCurseSubAt=elapsed;
    toast(tf("呪いで再配置できない。あと{s}秒。",{s:sec}),2.2);
  }
  refreshSelectedUI();updateCurseFill();
}
function safeShrinkActive(){
  return !!(boss.active&&boss.kind==="nokanshi"&&boss.mode!=="retreated");
}
function effRange(m){
  if(!safeShrinkActive())return monRange(m);
  var mud=m.abilities.indexOf("nare")>=0;
  return monRange(m)*(strongestMode?(mud?0.96:0.9):
    slimeMode?0.82:(mud?0.85:0.68));
}
/* displayed circle == safe judgement: while an enemy is inside the
   circle and the player stays in it, the circle cracks and shrinks;
   leaving the circle lets it grow back. No enemy inside = no shrink. */
function safeRange(m){return effRange(m)*(1-0.55*(m.crack||0))}
function crackRate(m){
  var base=strongestPartner(m)?0.3:soloPartner(m)?0.5:isChimera(m)?0.9:
    m.species==="夜の納棺師"?0.3:BOSS_POWER[m.species]?0.5:1;
  return m.abilities.indexOf("nare")>=0?base*0.45:base;
}
/* force-recall a deployed monster (roar / scalpel / broken circle):
   the circle drops at once, catch grace covers the player who was
   standing in it, and the redeploy lock makes the loss stick */
function recallDeployed(m,lockSec){
  if(!m.deployed||m.leftParty||strongestPartner(m))return false;
  var wasInside=Math.hypot(player.x-m.homeX,player.z-m.homeZ)<=monRange(m);
  var wasSafe=playerSafe();
  spawnBurst(m.x,0.8,m.z,0xbfd4cc,30,2.2);
  spawnRingEffect(m.homeX,m.homeZ,0xd84a3a,1.8);
  hideFromField(m);
  m.stunT=0;m._stunShown=false;
  if(lockSec)startDeployLock([m],lockSec);
  if(wasSafe&&wasInside&&!playerSafe())grantCatchGrace(3);
  return true;
}
var boss=(function(){
  var meshes={};
  Object.keys(BOSS_KINDS).forEach(function(kind){
    var cfg=BOSS_KINDS[kind];
    var mesh=buildMonsterMesh(SPECIES[cfg.species].traits);
    mesh.scale.setScalar(cfg.scale);
    [-0.07,0.07].forEach(function(dx){
      var eye=new THREE.Mesh(new THREE.SphereGeometry(0.04,10,8),
        new THREE.MeshBasicMaterial({color:0xff3b2e,transparent:true}));
      eye.position.set(dx,1.62,0.19);mesh.add(eye);
    });
    if(kind==="surgeon"){
      /* scalpel in hand */
      var blade=new THREE.Mesh(new THREE.ConeGeometry(0.035,0.34,10),
        std(0xd8e4e8,0.2,0.95));
      blade.position.set(0.42,0.62,0.22);blade.rotation.z=2.4;mesh.add(blade);
    }
    if(kind==="nokanshi"){
      /* a coffin carried on the back */
      var coffin=new THREE.Mesh(new THREE.BoxGeometry(0.55,1.5,0.22),MAT.coffin);
      coffin.position.set(0,1.05,-0.34);coffin.rotation.x=0.1;mesh.add(coffin);
      var cross1=new THREE.Mesh(new THREE.BoxGeometry(0.05,0.4,0.03),
        std(0xc8a44a,0.4,0.8));
      cross1.position.set(0,1.3,-0.47);mesh.add(cross1);
      var cross2=new THREE.Mesh(new THREE.BoxGeometry(0.24,0.05,0.03),
        std(0xc8a44a,0.4,0.8));
      cross2.position.set(0,1.38,-0.47);mesh.add(cross2);
    }
    /* clone + cache every material once: intro fade and hit/guard
       flashes then touch this list, never a per-frame traverse, and
       shared materials (coffin) are never faded by accident */
    var mats=[];
    mesh.traverse(function(o){
      if(o.isMesh&&o.material){
        o.material=o.material.clone();o.material.transparent=true;
        if(mats.indexOf(o.material)<0)mats.push(o.material);
      }
    });
    mesh.userData.mats=mats;
    mesh.visible=false;scene.add(mesh);
    meshes[kind]=mesh;
  });
  var label=makeLabel(1.05);
  label.visible=false;scene.add(label);
  return{isBoss:true,kind:"director",name:"夜の院長",meshes:meshes,
    mesh:meshes.director,label:label,active:false,
    hp:12,maxHp:12,x:20,z:0,yaw:0,phase:1,mode:"chase",modeT:0,
    roarT:9,chargeT:7,summonT:16,fridgeT:6,warnT:0,guardT:0,path:[],repath:0,
    chargeDir:null,flashT:0,phaseSeed:Math.random()*6};
})();
function setBossKind(kind){
  boss.kind=kind;
  var cfg=bossCfg();
  boss.name=cfg.name;
  boss.maxHp=cfg.hp;
  Object.keys(boss.meshes).forEach(function(k){
    boss.meshes[k].visible=false;
  });
  boss.mesh=boss.meshes[kind];
  boss.label.userData.setText(dispName(cfg.name),t("大きな怨霊"),"#f2d8c8");
  $("bossName").textContent=dispName(cfg.name);
  if(typeof dexSeen!=="undefined")dexSeen[cfg.name]=true;
}
function updateBossBar(){
  $("bossHpFill").style.width=clamp(boss.hp/boss.maxHp*100,0,100)+"%";
}
function bossWarn(msg,sec){
  $("bossWarn").textContent=t(msg);boss.warnT=sec||2.4;
}
function hideBoss(){
  boss.active=false;bossDark=false;
  Object.keys(boss.meshes).forEach(function(k){boss.meshes[k].visible=false});
  boss.label.visible=false;
  $("bossBar").classList.add("hidden");
  $("bossWarn").textContent="";
}
var BOSS_INTRO_SEC=4.2;
function bossRetreat(){
  var cfg=bossCfg();
  boss.mode="retreated";boss.modeT=0;boss.path=[];
  boss.mesh.visible=false;boss.label.visible=false;
  $("bossBar").classList.add("hidden");
  if(boss.kind==="surgeon")setFloorDoor(doorSurgery,true,false,true);
  if(boss.kind==="nokanshi")setFloorDoor(doorMorgue,true,false,true);
  SFX.moan();
  setStage(cfg.approach,false);
  /* side rooms already done: returning east re-triggers the boss
     directly instead of replaying the whole sub-route */
  subIdx=(SUBROUTES[stage]||[]).length;
  applySubObjective();autosave();
  toast(tf("{name}は消えた。戻れば、体力全回復で現れる。",{name:dispName(cfg.name)}),3.2);
}
function resetBossFight(kind){
  if(kind)setBossKind(kind);
  var cfg=bossCfg();
  boss.hp=boss.maxHp;boss.phase=1;
  boss.mode="intro";boss.modeT=BOSS_INTRO_SEC;catchGraceT=0;
  boss.roarT=13;boss.chargeT=10;boss.summonT=18;boss.fridgeT=6;boss.guardT=0;
  boss.campT=0;boss.campX=0;boss.campZ=0;boss.campWarned=false;boss.slashCount=0;
  boss.orbitT=0;boss.orbitX=0;boss.orbitZ=0;boss.orbitWarned=false;
  boss.warnT=0;boss.flashT=0;boss._stuckT=0;boss._phaseT=0;boss._stuckX=cfg.spawn[0];boss._stuckZ=cfg.spawn[1];
  boss.x=cfg.spawn[0];boss.z=cfg.spawn[1];boss.yaw=Math.PI/2;
  boss.path=[];boss.repath=0;
  boss.active=true;bossDark=false;
  boss.mesh.visible=true;boss.label.visible=true;
  boss.mesh.position.set(boss.x,0,boss.z);
  boss.mesh.rotation.y=boss.yaw;
  boss.mesh.userData.mats.forEach(function(mt){mt.opacity=0});
  $("bossBar").classList.remove("hidden");
  bossWarn(tf("大きな気配……{name}が姿を現している。今のうちに配置を！",{name:dispName(cfg.name)}),
    BOSS_INTRO_SEC);
  updateBossBar();
}
function triggerBossIntro(kind){
  var cfg=BOSS_KINDS[kind];
  enemies.forEach(function(e){
    e.active=false;e.mesh.visible=false;e.label.visible=false;
    e.pendingChoice=false;e.appearing=false;e.respawnT=0;
  });
  clearRecruitQueue();
  setStage(cfg.stage,false);
  hideBoss();
  flickerT=2.6;
  if(kind==="surgeon"){
    setFloorDoor(doorSurgery,false,false,true);
    shakeT=fxReduced()?0:0.4;
  }
  if(kind==="nokanshi"){
    setFloorDoor(doorMorgue,false,false,true);
    shakeT=fxReduced()?0:0.4;
  }
  setTimeout(function(){SFX.bell()},500);
  setTimeout(function(){SFX.moan()},1300);
  if(bossIntroSeen[kind]){
    resetBossFight(kind);
    toast(tf("{name}が戻ってきた。体力は全回復だ。",{name:dispName(cfg.name)}),3.2);
    return;
  }
  bossIntroSeen[kind]=true;
  var ps=partnerState();
  var introLine=kind==="director"?
      "アオスライムが震えながら、前に出た。\n「だいじょうぶ。ぼくが、まもるから。」":
    kind==="surgeon"?
      "アオスライムが、メスの光から目をそらした。\n「こわいけど……逃げないよ。」":
    kind==="socho"?
      "アオスライムが、小さく跳ねた。\n「院長と執刀医、両方だね。でも、ここまで来たよ。」":
      "アオスライムが、霧を見つめている。\n「棺の音がする。……手、離さないでね。」";
  var partnerLine=ps==="nare"?
    "足元で、なれのはてがうめいた。\n「……う、うぅ……」":
    ps==="restored"?
    "アオスライムは、少し離れたところで震えている。\n「……」":
    introLine;
  var pages;
  if(kind==="director"){
    player.x=14.5;player.z=0;player.yaw=-Math.PI/2;player.pitch=0;
    pages=[
      "非常口の扉は、開かなかった。\n代わりに、廊下の奥の暗闇が、ゆっくりと立ち上がった。",
      "大きな怨霊――<b>夜の院長</b>。\nこの廃病院の主が、脱出を阻んでいる。",
      tf("{partner}\n院長が姿を現すまで少し時間がある。今のうちにモンスターを配置しよう。\n培養液の部屋へ逃げ込めば院長は消える。けれど出口へ向かえば、また現れる。逃げ場では勝てない。",{partner:t(partnerLine)})];
  }else if(kind==="surgeon"){
    pages=[
      "背後で、扉が閉まる音がした。\n病棟エリアへ戻る扉は、もう開かない。",
      "無影灯の下に、大きな怨霊――<b>夜の執刀医</b>。\nこのエリア全域に、呪いが満ちていく。",
      tf("{partner}\n回収すると{s}秒、再配置できない。培養液の部屋へ逃げ込めば執刀医は消える。ただし体力は全回復で戻る。",{partner:t(partnerLine),s:curseLockSec()})];
  }else if(kind==="socho"){
    pages=[
      "院長室の奥、重い机の前に、大きな影が立ち上がった。",
      "<b>夜の総長</b>。院長の咆哮と、執刀医の呪い。\nその両方を持つ、キメラのような怨霊。",
      tf("{partner}\n培養液の部屋へ逃げ込めば総長は消える。ただし体力は全回復で戻る。",{partner:t(partnerLine)})];
  }else{
    pages=[
      "背後で、非常階段の扉が閉まった。\n冷蔵庫の扉が、ひとつ、またひとつと軋む。",
      "白い霧の中から、棺を背負った大きな怨霊――<b>夜の納棺師</b>。",
      tf("{partner}\n安全地帯が狭まる。培養液の場所へ逃げ込めば納棺師は消える。ただし体力は全回復で戻る。",{partner:t(partnerLine)})];
  }
  toast("……大きな気配がする。配置の準備を。",3.4);
  showStory(dispName(cfg.name),pages,function(){
    state="playing";pokeDock();pokeObjective(6);
    resetBossFight(kind);
    SFX.bell();shakeT=fxReduced()?0:0.35;
    toast(tf("{name}が姿を現している……今のうちに配置を！",{name:dispName(cfg.name)}),4);
  });
}
function summonMinions(n,atSpots){
  if(slimeMode&&!atSpots)n=Math.max(1,n-1); /* solo: one fewer minion */
  var cfg=bossCfg(),spawned=0;
  var spots=(atSpots||cfg.summonSpots).slice().sort(function(a,b){
      return Math.hypot(b[0]-player.x,b[1]-player.z)-
             Math.hypot(a[0]-player.x,a[1]-player.z)})
    .filter(function(pt,i){return atSpots||i===0||
      Math.hypot(pt[0]-player.x,pt[1]-player.z)>=6.5});
  for(var i=0;i<enemies.length&&spawned<n;i++){
    var e=enemies[i];
    if(e.active||cfg.summonKeys.indexOf(e.key)<0)continue;
    activateEnemy(e,spots[spawned]||spots[0]||cfg.spawn);
    e.mode="wander";e.wp=null;e.path=[];e.loseTimer=0;
    spawned++;
  }
  if(spawned&&!atSpots){SFX.moan();toast("遠くで、取り巻きの怨霊の気配がする……！",2.8)}
  return spawned;
}
function fridgeSummon(n){
  if(slimeMode)n=Math.max(1,n-1);
  var doors=fridgeDoors.slice().sort(function(){return Math.random()-0.5});
  var spawned=0;
  for(var i=0;i<Math.min(n,doors.length);i++){
    var d=doors[i];
    d.target=1;d.timer=2.6;
    spawnBurst(d.x-0.4,1.1,d.z,0xd8ecf4,34,1.6);
    spawnRingEffect(d.x-0.6,d.z,0xbfe0f2,1.6);
    spawned+=summonMinions(1,[[d.x-0.9,d.z]]);
  }
  SFX.creak();setTimeout(function(){SFX.clunk()},420);
  if(spawned)toast("冷蔵庫の扉が開いた……！",2.6);
}
/* 夜の納棺師: teleport beside the target and slash three times */
function updateTripleSlash(m,dt){
  var tr=m.triple;if(!tr)return false;
  tr.t+=dt;
  var tgt=tr.target;
  var alive=tgt&&(tgt.isBoss?boss.active:(tgt.active&&tgt.fading>=0));
  var slashTimes=[0.14,0.38,0.62];
  if(alive&&tr.hits<3&&tr.t>=slashTimes[tr.hits]){
    var ang=tr.baseAng+tr.hits*2.1;
    m.x=tgt.x+Math.sin(ang)*0.95;m.z=tgt.z+Math.cos(ang)*0.95;
    var pp={x:m.x,z:m.z};collideCircle(pp,0.35,wallBlockers);m.x=pp.x;m.z=pp.z;
    m.mesh.position.set(m.x,0.35,m.z);
    m.mesh.rotation.y=Math.atan2(tgt.x-m.x,tgt.z-m.z);
    m.mesh.scale.setScalar((m.baseScale||1)*1.12);
    spawnBurst(tgt.x,1.1,tgt.z,0xcfe8ff,30,2.6);
    spawnRingEffect(tgt.x,tgt.z,0xcfe8ff,1.5);
    SFX.slash(tr.hits);
    tr.hits++;
    if(tgt.isBoss)hitBoss(m,2,true);
    else if(tr.hits>=3&&tgt.active&&tgt.fading>=0)banishEnemy(tgt,m);
  }
  if(tr.t>=0.95||!alive&&tr.t>=0.5){
    m.triple=null;m.attackT=0;
    m.cooldown=BOSS_POWER[m.species]?BOSS_POWER[m.species].cooldown:
      strongestPartner(m)?
        (m.abilities.indexOf("range")>=0?1.25:1.55):3.2;
    m.x=m.homeX;m.z=m.homeZ;m.tx=m.homeX;m.tz=m.homeZ;m.wanderT=0.6;
    m.mesh.position.set(m.x,0.12,m.z);
    m.mesh.scale.setScalar(m.baseScale||1);
    spawnBurst(m.x,0.8,m.z,0x2a2f3a,24,1.8);
    SFX.teleport();
    refreshSelectedUI();
  }
  return true;
}
var lastGuardToastAt=-99;
function hitBoss(byMon,dmgOverride,pierce){
  if(!boss.active)return false;
  var cfg=bossCfg();
  /* anti-cluster guard: right after an intercept lands, the boss
     swats the next ones away for a moment — three monsters lunging
     at once land one hit, not three. Stagger the placements (or
     the redeploys) so intercepts arrive one after another. The
     triple slash is a single attack and pierces; the strongest
     slime is never swatted. A swatted monster's cooldown is partly
     refunded by the caller, so the lesson is timing, not a stall.
     Solo slime intercepts are slower than the guard, so the solo
     baseline is untouched. */
  if(!pierce&&boss.guardT>0&&!strongestPartner(byMon)){
    spawnBurst(boss.x,1.6,boss.z,0x9fb4a8,26,2);
    spawnRingEffect(boss.x,boss.z,0x9fb4a8,1.6);
    noiseHit(0.18,500,0.12,"bandpass");
    if(elapsed-lastGuardToastAt>7){
      lastGuardToastAt=elapsed;
      toast("迎撃が弾かれた！ 同時に当てても効かない。ずらして当てよう。",2.6);
    }
    return false;
  }
  var dmg=dmgOverride||((byMon&&BOSS_POWER[byMon.species])?BOSS_POWER[byMon.species].dmg:
    strongestPartner(byMon)?4:soloPartner(byMon)?2:
    isChimera(byMon)&&byMon.depth>=2?2:1);
  boss.hp-=dmg;updateBossBar();
  boss.guardT=slimeMode?1.0:isChimera(byMon)?1.6:1.2;
  boss.flashT=0.25;boss.mode="stagger";
  boss.modeT=strongestPartner(byMon)?2.6:soloPartner(byMon)?2.2:
    (byMon&&BOSS_POWER[byMon.species])?1.6:isChimera(byMon)?1.1:1.15;
  var dx=boss.x-byMon.homeX,dz=boss.z-byMon.homeZ,d=Math.hypot(dx,dz)||1;
  var pp={x:boss.x+dx/d*0.9,z:boss.z+dz/d*0.9};
  collideCircle(pp,0.5,wallBlockers);
  boss.x=clamp(pp.x,cfg.bounds[0],cfg.bounds[1]);
  boss.z=clamp(pp.z,cfg.bounds[2],cfg.bounds[3]);
  spawnBurst(boss.x,1.8,boss.z,0xffd9a0,40,2.8);
  SFX.sting();
  if(boss.hp<=0){bossDefeated();return true}
  if(boss.phase===1&&boss.hp<=boss.maxHp*0.66){
    boss.phase=2;boss.mode="phaseBreak";boss.modeT=2.8;
    SFX.roar();SFX.bell();shakeT=fxReduced()?0:0.45;flickerT=1.8;
    grantCatchGrace(2.5);
    bossWarn(tf("{name}が怯んで下がった——第二段階！ 今のうちに置き直して！ 動きが速くなる！",{name:dispName(cfg.name)}),3.6);
    if(cfg.fridge)fridgeSummon(slimeMode?2:3);else summonMinions(1);
    setTimeout(function(){partnerSay(
      ["第二段階だよ。置き直して、構えよう。","怯んでる今がチャンスだね。"],true)},1600);
  }else if(boss.phase===2&&boss.hp<=boss.maxHp*0.33){
    boss.phase=3;boss.mode="phaseBreak";boss.modeT=3.0;
    bossDark=true;flickerT=2.6;
    SFX.roar();SFX.bell();shakeT=fxReduced()?0:0.6;
    grantCatchGrace(2.5);
    bossWarn(tf("照明が落ちた…{name}、最終段階！ 怯んでいる間に配置を整えて！",{name:dispName(cfg.name)}),3.8);
    if(cfg.fridge)fridgeSummon(slimeMode?3:4);else summonMinions(2);
    setTimeout(function(){partnerSay(
      ["最終段階……あと少しだよ！","暗いけど、円の光が見えるよ。"],true)},1600);
  }else{
    toast(tf("迎撃が当たった！ {name}が怯んでいる（残り {hp}）",{name:dispName(cfg.name),hp:boss.hp}),1.8);
  }
  return true;
}
function bossDefeated(){
  var cfg=bossCfg(),kind=boss.kind;
  if(typeof defeatedSpecies!=="undefined")defeatedSpecies[cfg.name]=true;
  boss.active=false;bossDark=false;party.forEach(function(m){m.curseT=0});
  spawnBurst(boss.x,1.8,boss.z,0xc8ffe0,90,3.6);
  spawnRingEffect(boss.x,boss.z,0xc8ffe0,3.4);
  boss.mesh.visible=false;boss.label.visible=false;
  $("bossBar").classList.add("hidden");
  enemies.forEach(function(e){
    if(e.appearing||e.pendingChoice)return;
    e.active=false;e.mesh.visible=false;e.label.visible=false;e.respawnT=0;
  });
  SFX.bell();setTimeout(function(){SFX.dawn()},600);
  var ps=partnerState();
  if(ps==="nare")setTimeout(function(){SFX.moan()},900);
  var bossLine=kind==="director"?
      "アオスライムが、ぷるんと跳ねた。\n「やったね。あの咆哮、もう聞こえない。病棟エリア、抜けたよ。」":
    kind==="surgeon"?
      "アオスライムが、ぷるんと跳ねた。\n「やったね。大丈夫、ぼくたちなら帰れるよ。呪いも、もう解けたね。」":
    kind==="socho"?
      "アオスライムが、ぷるんと跳ねた。\n「やったね。院長室エリアも抜けた。出口、近いよ。」":
      "アオスライムが、ぷるんと跳ねた。\n「やったね。夜明けだ。ぼくたち、帰れるよ。」";
  var partnerLine=ps==="nare"?
    "足元で、なれのはてがうめいた。\n「……う、うぅ……」":
    ps==="restored"?
    "アオスライムは、少し離れたところから見ている。\n「……」":
    bossLine;
  var pages,done;
  if(kind==="director"){
    floor1Clear=true;
    pages=[
      "最後の迎撃が届いた。\n夜の院長は膝をつき、静かにこちらを見つめている。",
      partnerLine,
      "非常口のロックが、かちりと外れた。\nけれど扉の向こうは、外じゃなかった。\n冷たい光の、手術エリアが続いている。"];
    done=function(){
      state="playing";
      cardDoorOpen=true;readerLampMat.emissive.setHex(0x22aa44);
      var ci=colliders.indexOf(cardDoorCollider);if(ci>=0)colliders.splice(ci,1);
      var wi=wallBlockers.indexOf(cardDoorCollider);
      if(wi>=0){wallBlockers.splice(wi,1);wallVersion++}
      setStage(5,false);pokeDock();
      toast("扉が開いた。先は手術エリアだ。",3.8);
    };
  }else if(kind==="surgeon"){
    floor2Clear=true;
    pages=[
      "最後の迎撃が届いた。\n夜の執刀医は無影灯の下に崩れ、静かになった。",
      partnerLine,
      "閉まっていた扉が開く音がした。\n奥の扉も開いている。先は、院長室。"];
    done=function(){
      state="playing";
      setFloorDoor(doorSurgery,true,false,true);
      setFloorDoor(doorOffice,true,false,false);
      setStage(8,false);pokeDock();
      toast("扉が開いた。院長室へ進める。",3.8);
    };
  }else if(kind==="socho"){
    var hardWasUnlocked=hardUnlocked();
    gameCleared=true;
    clearRecords[currentModeKey()].surface=true;
    pages=[
      "最後の迎撃が届いた。\n夜の総長は重い机にもたれ、静かに目を閉じた。",
      partnerLine,
      "奥の扉が開き、朝の光が差し込んでいる。出口へ出られる。\n……どこかで、別の扉が開いた音がした気がする。"];
    done=function(){
      state="playing";
      setFloorDoor(doorFinal,true,false,true);
      dawnLight.intensity=30;
      setStairDoorVisual();
      setStage(11,false);pokeDock();
      updateVaccineVisibility();
      refreshModeUI();
      if(vaccineAvailable())applyVaccineObjective();
      else if(!hardWasUnlocked&&hardUnlocked())
        toast("出口へ出られる。タイトルで通常ハードも選べるようになったよ。",4.6);
      else toast("出口へ出られる。……どこかで、扉が開いた音がした気がする。",4.6);
    };
  }else{
    hiddenClear=true;
    pages=[
      "最後の迎撃が届いた。\n夜の納棺師は棺を下ろし、白い霧の中に消えていった。",
      partnerLine,
      "地下の扉が開き、朝の光が差し込んでいる。"];
    done=function(){
      state="playing";
      setFloorDoor(doorMorgue,true,false,true);
      setFloorDoor(doorTrueExit,true,false,false);
      dawnLight2.intensity=30;
      setStage(14,false);pokeDock();
      var leftP=leftPartner();
      updateVaccineVisibility();
      if(leftP&&!leftP.reunited){
        placeLeftPartnerAtExit(leftP);
        toast("アオスライムは地下の出口前で待っている。",4.2);
      }else if(vaccineAvailable())applyVaccineObjective();
      else toast("自由探索。地下の出口から出られる。",4.2);
    };
  }
  autosave();
  showStory(tf("{name} ― 決着",{name:dispName(cfg.name)}),pages,done);
}
/* forced-recall radius around the boss. The red ring is drawn at
   exactly this radius, so display and judgement always match, and
   it shows for 2.2s before the roar. */
function roarRadius(){return hardMode?7.4:6.5}
function pressureInterval(){
  var base;
  if(slimeMode)
    base=(boss.kind==="surgeon"||boss.kind==="nokanshi")?
      [14,12,10.5]:[12,10,8.5];
  else if(boss.kind==="socho")base=[10.5,9,8];
  else if(boss.kind==="nokanshi")base=[10.5,9,8];
  else if(boss.kind==="director")base=[10,8.5,7.5];
  else base=[10.5,9,8];
  return base[boss.phase-1]*(hardMode?(boss.kind==="director"?0.65:0.70):1);
}
function pressureWarnText(){
  var name=dispName(bossCfg().name);
  if(boss.kind==="surgeon")
    return tf("{name}がメスを大きく振り上げた…赤い円の中の配置が断たれる——円の外へ離れて。",{name:name});
  if(boss.kind==="nokanshi")
    return tf("{name}が棺の扉に手をかけた…赤い円の中の配置が閉ざされる——円の外へ離れて。",{name:name});
  return tf("{name}が大きく息を吸い込んでいる…咆哮が来る！ 赤い円の中だけ回収される——円の外へ離れて。",{name:name});
}
var bossRoarRing=null;
function updateRoarRing(t){
  if(!bossRoarRing){
    bossRoarRing=new THREE.Mesh(
      new THREE.RingGeometry(0.975,1,64),
      new THREE.MeshBasicMaterial({color:0xd84a3a,transparent:true,
        opacity:0.55,side:THREE.DoubleSide,depthWrite:false}));
    bossRoarRing.rotation.x=-Math.PI/2;bossRoarRing.position.y=0.05;
    bossRoarRing.renderOrder=3;bossRoarRing.visible=false;
    scene.add(bossRoarRing);
  }
  var show=boss.active&&bossCfg().pressure&&boss.mode==="chase"&&boss.roarT<=2.2;
  bossRoarRing.visible=!!show;
  if(show){
    var rr=roarRadius();
    bossRoarRing.scale.set(rr,rr,rr);
    bossRoarRing.position.x=boss.x;bossRoarRing.position.z=boss.z;
    bossRoarRing.material.opacity=0.45+0.25*Math.abs(Math.sin(t*4));
  }
}
function bossRoar(){
  /* Roar-class pressure for every boss, telegraphed by the red ring
     for 2.2s: director/socho roar, surgeon cuts with the scalpel,
     nokanshi closes the coffin door. Only deployed monsters inside
     the ring are lost; chimeras endure it in place (stunned briefly
     instead of recalled), pre-recalling during the telegraph or
     placing outside the ring avoids it entirely. Catch grace and a
     boss recovery window follow — never an unfair instant death.
     Displayed ring radius == judgement radius. */
  if(boss.kind==="surgeon")SFX.slash(3);
  else if(boss.kind==="nokanshi"){SFX.creak();setTimeout(function(){SFX.clunk()},250)}
  else{SFX.roar();SFX.bell()}
  shakeT=fxReduced()?0:0.55;
  var rr=roarRadius();
  var deployed=party.filter(function(m){return m.deployed&&!m.leftParty});
  var caught=deployed.filter(function(m){
    if(strongestPartner(m))return false; /* immunity */
    return Math.hypot(m.homeX-boss.x,m.homeZ-boss.z)<=rr});
  /* 咆哮しのぎ: +20% per deployed holder (max 60%), one roll per
     pressure; success negates the whole pressure for everyone */
  var guardCount=deployed.filter(function(m){
    return m.abilities.indexOf("earguard")>=0}).length;
  var guardChance=Math.min(0.6,guardCount*0.2);
  var pressureLabel=boss.kind==="surgeon"?"メスの一閃":
    boss.kind==="nokanshi"?"棺の扉":"咆哮";
  if(guardChance>0&&!slimeMode&&Math.random()<guardChance){
    window.__onryoGuardNegated=(window.__onryoGuardNegated||0)+1;
    spawnRingEffect(player.x,player.z,0x8fe3ae,3.4);
    toast(tf("{name}をしのいだ！（咆哮しのぎ {p}%）",
      {name:t(pressureLabel),p:Math.round(guardChance*100)}),2.4);
    if(boss.mode!=="intro"&&boss.mode!=="stagger"){
      boss.mode="recover";
      boss.modeT=slimeMode?1.3:hardMode?0.7:0.9;
    }
    return;
  }
  var recalledList=[],resisted=0;
  caught.forEach(function(m){
    if(m.abilities.indexOf("nare")>=0&&!slimeMode){
      if(stunDeployed(m,hardMode?1.6:1.1))resisted++;
    }else if(isChimera(m)&&!slimeMode){
      if(stunDeployed(m,hardMode?2.6:1.9))resisted++;
    }else recalledList.push(m);
  });
  var survived=deployed.length-caught.length;
  var recalled=0;
  recalledList.forEach(function(m){
    if(recallDeployed(m,0))recalled++;
  });
  if(strongestMode&&deployed.some(function(m){
       return strongestPartner(m)&&
         Math.hypot(m.homeX-boss.x,m.homeZ-boss.z)<=rr})){
    spawnRingEffect(boss.x,boss.z,0x6fd3ff,rr);
    partnerSay(["ぼくが、まもるから","咆哮なんて、へいきだよ",
      "だいじょうぶ、離れないよ","こわくない、まかせて"],true);
  }
  if(recalled){
    if(curseActive())startDeployLock(recalledList);
    else if(!slimeMode)startDeployLock(recalledList,hardMode?4.8:3.6);
  }
  if(boss.mode!=="intro"&&boss.mode!=="stagger"){
    boss.mode="recover";
    boss.modeT=slimeMode?1.3:hardMode?0.7:0.9;
  }
  if(recalled||resisted)grantCatchGrace(slimeMode?4:3);
  var pressureName=boss.kind==="surgeon"?"メスの一閃":
    boss.kind==="nokanshi"?"棺の扉が閉まった":"咆哮";
  bossWarn(recalled?
    (slimeMode?tf("{p}！ アオスライムがドックに戻された——猶予4秒、逃げて配置し直して！",{p:t(pressureName)}):
      tf("{p}！ 赤い円の中の配置モンスターが強制回収された——猶予3秒、逃げて全員配置し直して！",{p:t(pressureName)})):
    resisted?t("合体した子が耐えた！ 円は少しの間消える——離れて立て直そう。"):
    survived?tf("{p}！ 赤い円の外の配置は残った。",{p:t(pressureName)}):
    tf("{p}が響いた！",{p:t(pressureName)}),3.4);
  spawnRingEffect(boss.x,boss.z,0xd84a3a,rr);
  refreshSelectedUI();pokeDock();
}
function updateBoss(dt,t){
  if(shakeT>0)shakeT-=dt;
  updateRoarRing(t);
  if(!boss.active)return;
  var cfg=bossCfg();
  if(boss.mode==="retreated"){
    if(boss.kind==="director"&&stage===4&&player.x>=4&&player.z<3&&
       !inCultureRoom()){
      resetBossFight("director");
      toast("夜の院長が戻ってきた。体力は全回復だ。",3.6);
    }
    return;
  }
  /* culture room refuge: the boss vanishes, full-HP respawn later */
  if(boss.mode!=="intro"&&inCultureRoom()){bossRetreat();return}
  if(boss.warnT>0){boss.warnT-=dt;if(boss.warnT<=0)$("bossWarn").textContent=""}
  if(boss.flashT>0)boss.flashT-=dt;
  if(boss.guardT>0)boss.guardT-=dt;
  var tele=boss.mode==="chargeTele";
  var emHex=boss.flashT>0?0x7a1a12:tele?0x5a1408:
    boss.guardT>0?0x1c2a30:0x000000;
  var emInt=boss.flashT>0?1.4:tele?0.9+0.35*Math.sin(t*6):
    boss.guardT>0?0.8:0;
  if(boss._emHex!==emHex||tele){
    boss._emHex=emHex;
    boss.mesh.userData.mats.forEach(function(mt){
      if(mt.emissive){mt.emissive.setHex(emHex);mt.emissiveIntensity=emInt}
    });
  }
  var distP=Math.hypot(player.x-boss.x,player.z-boss.z);
  var speed=cfg.speed[boss.phase-1]*(slimeMode?1:hardMode?1.13:
      boss.kind==="director"?1.08:1.03)*
    mudSlowFactor(boss.x,boss.z,true);
  boss.modeT-=dt;
  if(boss.mode==="intro"){
    var k=clamp(1-boss.modeT/BOSS_INTRO_SEC,0,1);
    boss.mesh.userData.mats.forEach(function(mt){mt.opacity=k});
    boss.yaw=Math.atan2(player.x-boss.x,player.z-boss.z);
    if(boss.modeT<=0){
      boss.mode="chase";boss.path=[];boss.repath=0;
      boss.mesh.userData.mats.forEach(function(mt){mt.opacity=1});
      SFX.roar();shakeT=fxReduced()?0:0.4;
      bossWarn(tf("{name}が動き出した！ 緑の円に誘い込んで迎撃させよう。",{name:dispName(cfg.name)}),3);
    }
  }else if(boss.mode==="phaseBreak"){
    /* falls back toward its spawn, untouchable; the player uses the
       window to recall / redeploy before the next phase starts */
    var sx=cfg.spawn[0]-boss.x,sz=cfg.spawn[1]-boss.z;
    var sd=Math.hypot(sx,sz);
    if(sd>0.4){
      boss.x+=sx/sd*Math.min(sd,3.4*dt);
      boss.z+=sz/sd*Math.min(sd,3.4*dt);
      var bp={x:boss.x,z:boss.z};collideCircle(bp,0.5,wallBlockers);
      boss.x=clamp(bp.x,cfg.bounds[0],cfg.bounds[1]);
      boss.z=clamp(bp.z,cfg.bounds[2],cfg.bounds[3]);
    }
    boss.yaw=Math.atan2(player.x-boss.x,player.z-boss.z);
    if(boss.modeT<=0){
      boss.mode="chase";boss.path=[];boss.repath=0;
      SFX.roar();
      bossWarn(tf("{name}が動き出した！ 緑の円に誘い込んで迎撃させよう。",{name:dispName(cfg.name)}),2.8);
    }
  }else if(boss.mode==="recover"){
    boss.yaw=Math.atan2(player.x-boss.x,player.z-boss.z);
    if(boss.modeT<=0){boss.mode="chase";boss.path=[];boss.repath=0}
  }else if(boss.mode==="stagger"){
    if(!slimeMode&&cfg.pressure)boss.roarT-=dt*0.6;
    if(boss.modeT<=0)boss.mode="chase";
  }else if(boss.mode==="chargeTele"){
    boss.yaw=Math.atan2(player.x-boss.x,player.z-boss.z);
    if(boss.modeT<=0){
      boss.mode="charge";boss.modeT=0.6;
      var d=Math.hypot(player.x-boss.x,player.z-boss.z)||1;
      boss.chargeDir={x:(player.x-boss.x)/d,z:(player.z-boss.z)/d};
      SFX.roar();
    }
  }else if(boss.mode==="charge"){
    boss.x+=boss.chargeDir.x*7.4*dt;
    boss.z+=boss.chargeDir.z*7.4*dt;
    var cp={x:boss.x,z:boss.z};collideCircle(cp,0.5,wallBlockers);
    boss.x=clamp(cp.x,cfg.bounds[0],cfg.bounds[1]);
    boss.z=clamp(cp.z,cfg.bounds[2],cfg.bounds[3]);
    boss.yaw=Math.atan2(boss.chargeDir.x,boss.chargeDir.z);
    /* a boss charge ploughs a wider lane through a clustered
       party (1.8m); spread placements and sidestepping avoid it */
    var chargeStunR=!slimeMode?1.8:1.05;
    party.forEach(function(m){
      if(m.deployed&&!(m.stunT>0)&&!m.resting&&
         Math.hypot(m.homeX-boss.x,m.homeZ-boss.z)<chargeStunR){
        var wasSafeCharge=playerSafe();
        stunDeployed(m,isChimera(m)?2.6:slimeMode?3.2:2.8);
        toast(wasSafeCharge&&!playerSafe()?
          "突進で安全地帯が消えた！ 猶予3秒——離れて、全員回収して配置し直そう。":
          tf("突進が {name} の配置を崩した！ 緑の円が消えた。全員回収して配置し直そう。",{name:monDispName(m)}),3.4);
        spawnBurst(m.homeX,0.8,m.homeZ,0xd84a3a,34,2.4);
        refreshSelectedUI();
      }
    });
    if(boss.modeT<=0){boss.mode="recover";boss.modeT=1.0;
      boss.chargeT=slimeMode?(boss.phase>=3?7.5:9.5):
        (boss.phase>=3?5:6)*(hardMode?0.78:1)}
  }else{
    /* anti-stuck: a boss wedged on a wall corner phases through it
       (it is a ghost) instead of freezing the fight forever */
    boss._stuckT=(boss._stuckT||0)+dt;
    if(boss._stuckT>2.5){
      if(Math.hypot(boss.x-(boss._stuckX||0),boss.z-(boss._stuckZ||0))<0.4&&
         distP>3)boss._phaseT=1.2;
      boss._stuckT=0;boss._stuckX=boss.x;boss._stuckZ=boss.z;
    }
    if(boss._phaseT>0){
      boss._phaseT-=dt;
      var pdx=player.x-boss.x,pdz=player.z-boss.z,pd=Math.hypot(pdx,pdz)||1;
      boss.yaw=Math.atan2(pdx,pdz);
      boss.x=clamp(boss.x+pdx/pd*speed*dt,cfg.bounds[0],cfg.bounds[1]);
      boss.z=clamp(boss.z+pdz/pd*speed*dt,cfg.bounds[2],cfg.bounds[3]);
      boss.path=[];boss.repath=0;
    }
    boss.repath-=dt;
    if(boss.repath<=0){
      var tx=player.x,tz=player.z;
      if(boss.kind==="surgeon"&&boss.campT>4){
        var campMon=safeMon();
        if(campMon){tx=campMon.homeX;tz=campMon.homeZ}
      }
      boss.path=findPath(boss.x,boss.z,tx,tz);boss.repath=0.5;
    }
    if(boss._phaseT>0){/* phasing: movement above */}
    else if(boss.path.length){
      var wp=boss.path[0],dx=wp.x-boss.x,dz=wp.z-boss.z,d=Math.hypot(dx,dz);
      if(d<0.5)boss.path.shift();
      else{
        var targetYaw=Math.atan2(dx,dz),dy=targetYaw-boss.yaw;
        while(dy>Math.PI)dy-=Math.PI*2;while(dy<-Math.PI)dy+=Math.PI*2;
        boss.yaw+=clamp(dy,-2.2*dt,2.2*dt);
        boss.x+=Math.sin(boss.yaw)*speed*dt;
        boss.z+=Math.cos(boss.yaw)*speed*dt;
        var fp={x:boss.x,z:boss.z};collideCircle(fp,0.5,wallBlockers);
        boss.x=clamp(fp.x,cfg.bounds[0],cfg.bounds[1]);
        boss.z=clamp(fp.z,cfg.bounds[2],cfg.bounds[3]);
      }
    }
    if(cfg.pressure){
      boss.roarT-=dt;
      if(boss.roarT<=2.2&&boss.roarT+dt>2.2){
        bossWarn(pressureWarnText(),2.3);
        SFX.creak();
      }
      if(boss.roarT<=0){
        bossRoar();
        boss.roarT=pressureInterval();
      }
    }
    if(boss.kind==="surgeon"){
      /* anti-camp: sitting in one safe zone draws the scalpel.
         Warned first, then the zone is cut — in party mode the
         monster is recalled under the curse, solo it is stunned —
         with catch grace and a boss recovery window. Move between
         circles instead of idling. Never an instant kill. */
      var sm2=safeMon();
      if(sm2&&distP<13){
        if(Math.hypot(player.x-boss.campX,player.z-boss.campZ)>4.5){
          boss.campX=player.x;boss.campZ=player.z;
          boss.campT=0;boss.campWarned=false;
        }
        boss.campT+=dt;
        if(boss.campT>(slimeMode?(boss.phase>=2?4.8:5.5):(boss.phase>=2?3.4:3.8))&&!boss.campWarned){
          boss.campWarned=true;
          bossWarn("執刀医のメスが安全地帯を狙っている…同じ場所に居座ると切られる。移動か回収を。",2.8);
          SFX.creak();
        }
        if(boss.campT>(slimeMode?(boss.phase>=2?7.5:8.5):(boss.phase>=2?5.3:5.9))&&distP<7.5){
          boss.campT=0;boss.campWarned=false;boss.slashCount++;
          if(slimeMode)stunDeployed(sm2,3.4);
          else recallDeployed(sm2,curseLockSec());
          spawnBurst(sm2.homeX,0.9,sm2.homeZ,0xd84a3a,36,2.6);
          spawnRingEffect(sm2.homeX,sm2.homeZ,0xd84a3a,2.2);
          SFX.slash(3);shakeT=fxReduced()?0:0.3;
          bossWarn("メスが安全地帯を切り裂いた！ 猶予3秒——離れて、配置し直そう。",3.2);
          boss.mode="recover";boss.modeT=1.1;
          if(boss.phase>=2&&boss.slashCount%2===0)summonMinions(slimeMode?1:2);
          refreshSelectedUI();pokeDock();
        }
      }else{
        boss.campT=Math.max(0,boss.campT-dt*1.5);
        if(boss.campT===0)boss.campWarned=false;
      }
    }
    if(cfg.pressure||cfg.fridge){
      /* anti-orbit: circling one safe zone draws pressure sooner —
         roar comes early (warned, ring shown), minions/fridge too.
         Moving to a new spot resets it. Safe = never caught. */
      if(playerSafe()&&distP<14){
        if(Math.hypot(player.x-boss.orbitX,player.z-boss.orbitZ)>(slimeMode?7:5.5)){
          boss.orbitX=player.x;boss.orbitZ=player.z;
          boss.orbitT=0;boss.orbitWarned=false;
        }
        boss.orbitT+=dt;
        if(boss.orbitT>(slimeMode?4:3.8)&&!boss.orbitWarned){
          boss.orbitWarned=true;
          bossWarn("同じ場所に居続けると狙われる…配置場所を変えよう。",2.6);
        }
        if(boss.orbitT>6){
          boss.orbitT=0;boss.orbitWarned=false;
          if(!slimeMode)party.forEach(function(m){
            if(m.deployed&&!m.leftParty)m.crack=Math.min(1,(m.crack||0)+(hardMode?0.6:0.4))});
          if(cfg.pressure&&boss.roarT>2.3)boss.roarT=2.3;
          if(cfg.fridge&&boss.fridgeT>1.2)boss.fridgeT=1.2;
          if(boss.phase>=2)summonMinions(1);
        }
      }else{
        boss.orbitT=Math.max(0,boss.orbitT-dt*1.5);
        if(boss.orbitT===0)boss.orbitWarned=false;
      }
    }
    if(cfg.fridge){
      boss.fridgeT-=dt;
      if(boss.fridgeT<=0){
        fridgeSummon(boss.phase===1?1:2);
        boss.fridgeT=(slimeMode?(boss.phase===1?8:boss.phase===2?6.5:5):
          (boss.phase===1?6.5:boss.phase===2?5.5:4.5))*(hardMode?0.7:1);
      }
    }
    if(boss.phase>=2){
      boss.chargeT-=dt;
      if(boss.chargeT<=0&&distP>(slimeMode?3.4:2.4)&&distP<11.5&&
         losClear(boss.x,boss.z,player.x,player.z)){
        boss.mode="chargeTele";boss.modeT=1.2;
        bossWarn(tf("{name}が身をかがめた…突進が来る！ 横へ逃げて。",{name:dispName(cfg.name)}),1.9);
        SFX.creak();
      }else if(boss.chargeT<=0)boss.chargeT=1.2;
    }
    if(boss.phase>=(slimeMode?3:2)&&!cfg.fridge){
      boss.summonT-=dt;
      if(boss.summonT<=0){boss.summonT=slimeMode?17:hardMode?(boss.kind==="director"?6:8):
      boss.kind==="director"?10:12;summonMinions(1)}
    }
  }
  var bobY=Math.abs(Math.sin(t*3.4+boss.phaseSeed))*0.06;
  var teleScale=boss.mode==="chargeTele"?cfg.scale*0.91:
    boss.mode==="intro"?cfg.scale*(0.87+0.13*clamp(1-boss.modeT/BOSS_INTRO_SEC,0,1)):
    cfg.scale;
  if(boss.mode==="chargeTele"&&!fxReduced())
    boss.mesh.position.x=boss.x+rand(-0.03,0.03);
  boss.mesh.scale.setScalar(teleScale);
  if(boss.mode!=="chargeTele"||fxReduced())
    boss.mesh.position.set(boss.x,bobY,boss.z);
  else boss.mesh.position.y=bobY;
  boss.mesh.rotation.y=boss.yaw;
  boss.mesh.rotation.z=fxReduced()?0:Math.sin(t*1.4+boss.phaseSeed)*0.025;
  boss.label.position.set(boss.x,3.35+bobY,boss.z);
  if(distP<1.12&&!playerSafe()&&catchGraceT<=0&&state==="playing"&&
     boss.mode!=="intro"&&boss.mode!=="stagger"&&boss.mode!=="recover"&&
     boss.mode!=="phaseBreak"&&boss.mode!=="retreated")gameOver();
}

/* ================= GAME STATE ================= */
var STAGES=[
 {obj:"ナースステーションへ",
  target:{x:-7,z:7.2},checkpoint:{x:-17.5,z:9,yaw:-0.35},
  hint1:"病室を出て右へ。角に配置して迎撃させよう。",
  hint2:"矢印の方向へ。拾うものはない。"},
 {obj:"配電室へ",
  target:{x:3,z:9.5},checkpoint:{x:-7,z:5.4,yaw:-1.2},
  hint1:"廊下の南側、少し東。扉の前に配置を。",
  hint2:"部屋に入るだけ。"},
 {obj:"診察室へ",
  target:{x:15,z:-8.5},checkpoint:{x:3,z:5.4,yaw:-1.4},
  hint1:"廊下の北側、いちばん東。白衣のナースに注意。",
  hint2:"怨霊は確率で仲間になる（近くで見届けた時だけ）。"},
 {obj:"非常口の扉へ",
  target:{x:20.6,z:0},checkpoint:{x:15,z:-1.6,yaw:-1.57},
  hint1:"廊下を東の突き当たりまで。",
  hint2:"扉の先に大きな気配……配置の準備を。"},
 {obj:"夜の院長を迎撃で倒そう",
  target:{x:19,z:0},checkpoint:{x:14.5,z:0,yaw:-1.57},
  hint1:"緑の円に誘い込んで迎撃。咆哮は赤い円の中だけ回収——円の外で配置を。",
  hint2:"培養液の部屋へ逃げると院長は消える。出口へ向かうと戻ってくる。"},
 {obj:"手術エリアへ",
  target:{x:27,z:0},checkpoint:{x:19.5,z:0,yaw:-1.57},
  hint1:"扉の先は、外じゃなかった。",
  hint2:"培養液は各エリアにある。"},
 {obj:"手術エリアの奥へ",
  target:{x:47,z:0},checkpoint:{x:29.5,z:0,yaw:-1.57},
  hint1:"冷たい光のエリア。培養液は滅菌室。",
  hint2:"書類に、院長配合の記録がある。"},
 {obj:"夜の執刀医を迎撃で倒そう",
  target:{x:50,z:0},checkpoint:{x:43,z:0,yaw:-1.57},
  hint1:"メスの赤い円と呪いに注意。回収するとしばらく再配置できない。",
  hint2:"培養液の部屋で消える。体力は全回復で戻る。"},
 {obj:"院長室へ",
  target:{x:51,z:0},checkpoint:{x:49,z:0,yaw:-1.57},
  hint1:"奥の扉が開いた。",
  hint2:"配合は培養液で。"},
 {obj:"院長室の奥へ",
  target:{x:68,z:0},checkpoint:{x:53.5,z:0,yaw:-1.57},
  hint1:"培養液は秘書室。",
  hint2:"書類に、執刀医配合の記録がある。"},
 {obj:"夜の総長を迎撃で倒そう",
  target:{x:69.5,z:0},checkpoint:{x:61,z:0,yaw:-1.57},
  hint1:"咆哮と呪い。両方来る。",
  hint2:"培養液の部屋で消える。体力は全回復で戻る。"},
 {obj:"自由探索 ― 終わったら出口へ",
  target:{x:78,z:0},checkpoint:{x:69,z:0,yaw:-1.57},
  hint1:"出口付近で「病院から出る」。",
  hint2:"手術エリアの非常階段が、開いているかも。"},
 {obj:"霊安室の奥へ",
  target:{x:46,z:52},checkpoint:{x:30,z:52,yaw:-1.57},
  hint1:"培養液は入口のそば。",
  hint2:"冷蔵庫の扉に注意。"},
 {obj:"夜の納棺師を迎撃で倒そう",
  target:{x:48.5,z:52},checkpoint:{x:36,z:52,yaw:-1.57},
  hint1:"棺の赤い円と、安全地帯の縮小に注意。",
  hint2:"培養液の場所で消える。体力は全回復で戻る。"},
 {obj:"自由探索 ― 終わったら出口へ",
  target:{x:44,z:63},checkpoint:{x:40,z:52,yaw:-1.57},
  hint1:"地下の出口から出られる。",
  hint2:"配合も自由に。"}
];
var WANDER_POINTS=[[-19,0],[-7,0],[3,0],[12,0],[19,0],[-7,7],[12,7],[-7,-7],[3,-7],[15,-7]];
/* Sub-objectives densify each area without puzzles or item hunts:
   the arrow leads through side rooms (short horror beats, documents,
   slime reactions) and past the culture tank for a fusion stop
   before every boss. Stage indices are unchanged, so old saves and
   boss/door logic keep working; subIdx is saved alongside. */
var SUBROUTES={
 1:[{obj:"病室Aをのぞいてみよう",x:-7,z:-8.5,ev:"doll",
     hint1:"廊下の北側、ナースステーションの向かい。"}],
 2:[{obj:"薬品庫へ",x:12,z:9,ev:"pharmacy",
     hint1:"廊下の南側、配電室の東。書類があるかも。"}],
 3:[{obj:"培養液で合体してから非常口へ",x:-7,z:7.2,ev:"altar1",
     hint1:"ナースステーションの培養槽。合体すると迎撃が強くなる。"}],
 6:[{obj:"手術室2へ",x:32,z:-8.5,ev:"surg2",
     hint1:"廊下の北側、いちばん西の手術室。"},
    {obj:"滅菌室の培養液へ",x:40,z:9,ev:"altar2",
     hint1:"廊下の南側、真ん中。合体してから奥へ。"},
    {obj:"麻酔室へ",x:48,z:-8.5,ev:"anesthesia",
     hint1:"廊下の北側、いちばん東。書類があるかも。"}],
 9:[{obj:"資料室へ",x:56,z:-8,ev:"archive",
     hint1:"廊下の北側。書類があるかも。"},
    {obj:"秘書室の培養液へ",x:56,z:8,ev:"altar3",
     hint1:"廊下の南側。合体してから院長室の奥へ。"}],
 12:[{obj:"培養液の場所へ",x:32.6,z:58,ev:"altar4",
     hint1:"入口の南側。合体してから奥へ。"},
    {obj:"冷蔵庫の前へ",x:44,z:45.5,ev:"fridge",
     hint1:"霊安室の北側、冷蔵庫の並ぶ壁。"}]
};
var subIdx=0;
function subActive(){
  var r=SUBROUTES[stage];
  return r&&subIdx<r.length?r[subIdx]:null;
}
function applySubObjective(){
  /* the fusion mission exists only while a fusion is still owed:
     once fused (or in slime mode, where fusion is impossible) the
     sub-objective is skipped so text, arrow and the boss gate all
     point at the emergency door together */
  if(stage===3&&(fusionDone||slimeMode)){
    var r0=SUBROUTES[3];
    if(r0&&subIdx<r0.length&&r0[subIdx].ev==="altar1")subIdx++;
  }
  var sub=subActive();
  var obj=sub?sub.obj:STAGES[stage].obj;
  if(slimeMode&&/合体|配合/.test(obj))obj="非常口の扉へ";
  $("objectiveText").dataset.ja=obj;
  $("objectiveText").textContent=t(obj);
  $("hint").textContent="";$("hint").dataset.ja="";
  pokeObjective(5);
}
var state="title"; // title | playing | paused | party | tutorial | caught | ended
var objectiveOverride=null;
var stage=0,stageTime=0,playTime=0,powerOn=false,cardDoorOpen=false,cardDoorAnim=0;
var floor1Clear=false,floor2Clear=false,hiddenClear=false,curseUiWas=false,curseUiT=0;
var bossIntroSeen={};
var player={x:-17.5,z:9,yaw:0.5,pitch:0,stamina:100,crouch:false,hiding:false,
  flashOn:true,bobPhase:0,stepAcc:0,eyeH:1.62,_dashing:false};
var keys={},stickVec={x:0,y:0},dashToggle=false;
var toastTimer=null,heartT=0,creakT=14,flickerT=0,scareDone={},dangerLevel=0;
var recruitQueue=[],activeRecruit=null,recruitTimer=0;

var partnerSayAt=-99,partnerSayLast="";
function partnerSay(pool,force){
  if(state!=="playing"||(!force&&elapsed-partnerSayAt<45))return;
  var ps=partnerState();
  if(ps==="nare"){partnerSayAt=elapsed;toast("なれのはて「……う、うぅ……」",2.2);return}
  if(ps==="restored"){partnerSayAt=elapsed;toast("アオスライム「……」",2);return}
  var opts=pool.filter(function(s){return s!==partnerSayLast});
  if(!opts.length)return;
  var line=opts[(Math.random()*opts.length)|0];
  partnerSayLast=line;partnerSayAt=elapsed;
  toast("アオスライム「"+t(line)+"」",2.6);
}
function toast(msg,sec){
  var el=$("toast");el.textContent=t(msg);el.style.opacity=1;
  clearTimeout(toastTimer);
  toastTimer=setTimeout(function(){el.style.opacity=0},(sec||3.4)*1000);
}
function setStage(n,announce){
  stage=n;stageTime=0;objectiveOverride=null;subIdx=0;
  altar1BeatDone=false;
  if(runActive)autosave();
  applySubObjective();
  if(announce)toast(STAGES[n].obj,3);
}
function resetWorldForStage(n){
  clearBlackout();
  powerOn=n>=2;cardDoorOpen=n>=5;cardDoorAnim=cardDoorOpen?1:0;
  panelLampMat.emissive.setHex(powerOn?0x22aa44:0xaa1818);
  readerLampMat.emissive.setHex(cardDoorOpen?0x22aa44:0xaa1818);
  cardDoorPanel.position.z=cardDoorAnim*2.35;
  var ci=colliders.indexOf(cardDoorCollider);
  if(cardDoorOpen&&ci>=0)colliders.splice(ci,1);
  if(!cardDoorOpen&&ci<0)colliders.push(cardDoorCollider);
  var wi=wallBlockers.indexOf(cardDoorCollider);
  if(cardDoorOpen&&wi>=0)wallBlockers.splice(wi,1);
  if(!cardDoorOpen&&wi<0)wallBlockers.push(cardDoorCollider);
  setFloorDoor(doorSurgery,n!==7,true,false);
  setFloorDoor(doorOffice,n>=8,true,false);
  setFloorDoor(doorFinal,n>=11,true,false);
  setFloorDoor(doorMorgue,n!==13,true,false);
  setFloorDoor(doorTrueExit,hiddenClear||n>=14,true,false);
  dawnLight.intensity=n>=11?30:0;
  dawnLight2.intensity=(hiddenClear||n>=14)?30:0;
  setStairDoorVisual();
  party.forEach(function(m){m.curseT=0});
  player.crouch=false;player.hiding=false;player.stamina=100;
  $("hideOverlay").style.opacity=0;
  recallAll();
  clearRecruitQueue();
  var bossKind={4:"director",7:"surgeon",10:"socho",13:"nokanshi"}[n];
  if(bossKind)resetBossFight(bossKind);else hideBoss();
  enemies.forEach(function(e){
    e.pendingChoice=false;e.appearing=false;e.respawnT=0;e.fading=0;
    if(bossKind||e.def.stage>n){
      e.active=false;e.mesh.visible=false;e.label.visible=false;
    }else{
      activateEnemy(e);
      e.fading=0;e.fade=1;setEnemyOpacity(e,1);
    }
  });
}
function placeAtCheckpoint(){
  var c=STAGES[stage].checkpoint;
  player.x=c.x;player.z=c.z;player.yaw=c.yaw;player.pitch=0;
}
function startGame(fromStage,fresh){
  if(fresh)recruitRunToken++;
  runActive=true;
  shedArmT=performance.now()+6000;shedStrikes=0;lastStepT=0;
  clearInputs();
  initAudio();
  if(AC&&bgmGain){
    var nowA=AC.currentTime;
    bgmGain.gain.cancelScheduledValues(nowA);
    bgmGain.gain.setTargetAtTime(0.92*SETTINGS.bgmVol,nowA,0.8);
    if(bgmNext<nowA+1.2)bgmNext=nowA+1.2;
  }
  if(fresh){
    slimeMode=!!(slimeModeUnlocked&&slimeModeSelected);
    strongestMode=!!(slimeMode&&strongestSelected&&strongestUnlocked());
    hardMode=!!(!slimeMode&&hardSelected&&hardUnlocked());
    document.body.classList.toggle("slime-mode",slimeMode);
    playTime=0;scareDone={};
    gameCleared=false;floor1Clear=false;floor2Clear=false;hiddenClear=false;
    vaccineUsed=false;slimeRestored=false;bossIntroSeen={};party.forEach(function(m){m.curseT=0});
    objectiveOverride=null;
    if(typeof DEX!=="undefined")DEX["アオスライム"].desc=SLIME_DEX_NORMAL;
    updateVaccineVisibility();
    enemies.forEach(function(e){e.appearing=false;e.pendingChoice=false;updateEnemyLabel(e)});
    resetParty();
    dollTurned=false;if(dollHead)dollHead.rotation.y=0;
    lumpState.done=false;lumpState.active=false;
    watcherState.next=16;crosserState.next=24;ambStopT=30;
    scareWheelchair.position.set(-13.5,0,1.6);scareWheelchair.rotation.y=0.7;
  }
  resetWorldForStage(fromStage);
  setStage(fromStage,false);
  placeAtCheckpoint();
  updateVaccineVisibility();
  if(vaccineAvailable())applyVaccineObjective();
  applyScareSettings();
  state="playing";
  ["titleScreen","pauseScreen","overScreen","partyScreen","swapScreen","tutorialScreen","storyScreen","logScreen","settingsScreen","warnScreen","recruitScreen"]
    .forEach(function(id){$(id).classList.add("hidden")});
  camera.position.set(player.x,1.62,player.z);
  camera.rotation.set(0,player.yaw,0);
  $("hud").classList.remove("hidden");
  if(isTouch)$("touchUI").classList.remove("hidden");
  refreshSelectedUI();
  pokeDock();
  if(fresh){
    showStory("はじまり ― 雨宿りの廃病院",[
      "雨宿りのつもりで入った廃病院。\n気づけば、入口はもう開かなかった。",
      "そばにいるのは、相棒の<b>アオスライム</b>だけ。\nぷるん、と震えながら、それでもこちらを見上げている。",
      "廊下の奥から、怨霊たちの気配がする。\nふたりで出口を探して、この病院を脱出しよう。",
      "アオスライムが、ぷるんと跳ねた。\n\n<b>「一緒に脱出しようね！約束だよ！」</b>"
    ],function(){
      if(!tutorialSeen)showTutorial();
      else{state="playing";
        toast(strongestMode?"★最強スライム。咆哮も呪いも効かない。気持ちよく脱出しよう。":
          slimeMode?"スライムと一緒モード。仲間は増やせない。ふたりだけで脱出しよう。":
          hardMode?"通常ハード。ボスの圧が強い。合体と配置変更で乗り切ろう。":
          "雨宿りのつもりだったのに……入口が開かない。相棒のアオスライムと出口を探そう。",4.5)}
    });
  }
  else{grantCatchGrace(4); /* resume: time to deploy before a catch */
    toast(boss.active?tf("{name}との戦い、再開。姿を現すまでの猶予に、まずモンスターを配置しよう。",{name:dispName(boss.name)}):
    "チェックポイントから再開。モンスターを配置して進もう。",2.8)}
  if(fresh)autosave();
}

/* ================= COLLISION / LOS / PATH ================= */
function collideCircle(p,r,blockers){
  for(var i=0;i<blockers.length;i++){
    var b=blockers[i];
    var cx=clamp(p.x,b.x1,b.x2),cz=clamp(p.z,b.z1,b.z2);
    var dx=p.x-cx,dz=p.z-cz,d2=dx*dx+dz*dz;
    if(d2<r*r){
      if(d2>1e-8){var d=Math.sqrt(d2);p.x=cx+dx/d*r;p.z=cz+dz/d*r}
      else{
        var pl=p.x-b.x1,pr=b.x2-p.x,pt=p.z-b.z1,pb=b.z2-p.z;
        var m=Math.min(pl,pr,pt,pb);
        if(m===pl)p.x=b.x1-r;else if(m===pr)p.x=b.x2+r;
        else if(m===pt)p.z=b.z1-r;else p.z=b.z2+r;
      }
    }
  }
}
function losClear(x1,z1,x2,z2){
  var dist=Math.hypot(x2-x1,z2-z1),steps=Math.max(2,Math.ceil(dist/0.25));
  for(var i=1;i<steps;i++){
    var t=i/steps,x=x1+(x2-x1)*t,z=z1+(z2-z1)*t;
    for(var j=0;j<wallBlockers.length;j++){
      var b=wallBlockers[j];
      if(x>b.x1&&x<b.x2&&z>b.z1&&z<b.z2)return false;
    }
  }
  return true;
}
var NAV=[[-19,0],[-17,0],[-12,0],[-7,0],[-2,0],[3,0],[8,0],[12,0],[16,0],[20,0],
  [-17,4.6],[-7,4.6],[3,4.6],[12,4.6],[-7,-4.6],[3,-4.6],[15,-4.6],
  [-17,9],[-7,9],[3,9],[12,9],[-7,-9],[3,-9],[15,-9],[24,0],
  [31,0],[36,0],[42,0],[48,0],[32,4.6],[40,4.6],[48,4.6],[32,-4.6],[40,-4.6],[48,-4.6],
  [32,9],[40,9],[48,9],[32,-9],[40,-9],[48,-9],
  [55,0],[58,0],[56,6],[56,-6],[62,0],[66,0],[70,0],[64,6],[64,-6],[72,4],[72,-4],
  [31,52],[36,52],[42,52],[48,52],[40,46],[40,58],[46,46],[46,58]];
/* NAV-to-NAV line-of-sight never changes until a door opens, so it
   is cached: uncached, one findPath re-tests ~hundreds of edges
   against every wall, and several enemies repathing in the same
   frame could spike it. Start/target edges stay live. */
var navEdgeCache={},navEdgeVersion=-1;
function navLos(u,v,x1,z1,x2,z2){
  if(navEdgeVersion!==wallVersion){
    navEdgeCache={};navEdgeVersion=wallVersion;
  }
  var key=u*128+v,hit=navEdgeCache[key];
  if(hit===undefined){
    hit=losClear(x1,z1,x2,z2)?1:0;
    navEdgeCache[key]=hit;navEdgeCache[v*128+u]=hit;
  }
  return hit===1;
}
function findPath(sx,sz,tx,tz){
  if(losClear(sx,sz,tx,tz))return[{x:tx,z:tz}];
  var nodes=NAV.map(function(n){return{x:n[0],z:n[1]}});
  nodes.push({x:sx,z:sz});nodes.push({x:tx,z:tz});
  var S=nodes.length-2,T=nodes.length-1;
  var dist=[],prev=[],done=[];
  for(var i=0;i<nodes.length;i++){dist[i]=Infinity;prev[i]=-1;done[i]=false}
  dist[S]=0;
  for(var iter=0;iter<nodes.length;iter++){
    var u=-1,best=Infinity;
    for(var i2=0;i2<nodes.length;i2++)if(!done[i2]&&dist[i2]<best){best=dist[i2];u=i2}
    if(u<0||u===T)break;done[u]=true;
    for(var v=0;v<nodes.length;v++){
      if(done[v]||v===u)continue;
      var d=Math.hypot(nodes[v].x-nodes[u].x,nodes[v].z-nodes[u].z);
      if(d>14)continue;
      var clear=(u<NAV.length&&v<NAV.length)?
        navLos(u,v,nodes[u].x,nodes[u].z,nodes[v].x,nodes[v].z):
        losClear(nodes[u].x,nodes[u].z,nodes[v].x,nodes[v].z);
      if(!clear)continue;
      if(dist[u]+d<dist[v]){dist[v]=dist[u]+d;prev[v]=u}
    }
  }
  if(prev[T]<0&&T!==S)return[{x:tx,z:tz}];
  var path=[],cur=T;
  while(cur>0){path.unshift({x:nodes[cur].x,z:nodes[cur].z});cur=prev[cur];if(cur===S)break}
  return path.length?path:[{x:tx,z:tz}];
}

/* ================= INPUT ================= */
window.addEventListener("keydown",function(e){
  if(document.hidden)return;
  if(document.body.classList.contains("portrait-notice")&&
     !document.body.classList.contains("portrait-proceed")){
    e.preventDefault();return;
  }
  if(listeningAction){
    e.preventDefault();
    assignBind(listeningAction,e.code);
    return;
  }
  keys[e.code]=true;
  if(state==="playing"){
    /* number keys work exactly like tapping the dock slot: that one
       monster deploys/recalls. Holding a key down must not flip it
       and over (key repeat). */
    if(!e.repeat){
      var slotKey=-1;
      if(e.code===KEYBINDS.slot1)slotKey=0;
      else if(e.code===KEYBINDS.slot2)slotKey=1;
      else if(e.code===KEYBINDS.slot3)slotKey=2;
      else if(/^Numpad[123]$/.test(e.code)&&
              Object.keys(KEYBINDS).every(function(k){return KEYBINDS[k]!==e.code}))
        slotKey=+e.code.slice(6)-1;
      if(slotKey>=0){tapSlot(slotKey);e.preventDefault()}
    }
    if(!e.repeat){
      if(e.code===KEYBINDS.recruit&&activeRecruit)acceptRecruit();
      else if(e.code===KEYBINDS.interact)tryInteract();
      if(e.code===KEYBINDS.decline&&activeRecruit)declineRecruit(false);
      if(e.code===KEYBINDS.deploy)toggleDeploy();
      if(e.code===KEYBINDS.cycle)cycleMon();
      if(e.code===KEYBINDS.hide)toggleHide();
      if(e.code===KEYBINDS.flashlight)toggleFlashlight();
      if(e.code===KEYBINDS.pause&&!document.pointerLockElement)pauseGame();
    }
    /* a focused HUD/title button must not fire on Enter/Space mid-game */
    if(e.code==="Enter"||e.code==="Space")e.preventDefault();
  }else if(state==="title"&&(e.code==="Enter"||e.code==="Space")){
    if(!$("freshConfirmScreen").classList.contains("hidden"))return;
    if(progressForMode(selectedModeKey()))$("btnContinue").click();
    else $("btnStart").click();
  }
  else if(state==="tutorial"){
    if(e.code==="Enter"||e.code==="Space"||e.code===KEYBINDS.interact)$("btnTutorialNext").click();
    if(e.code==="ArrowLeft")$("btnTutorialBack").click();
    if(e.code==="Escape")$("btnTutorialSkip").click();
  }else if(state==="story"){
    if(e.code==="Enter"||e.code==="Space"||e.code===KEYBINDS.interact)storyNext();
    if(e.code==="ArrowLeft")storyBack();
    if(e.code==="Escape")storySkip();
  }else if(state==="warn"){
    if(e.code==="Enter"||e.code===KEYBINDS.interact)proceedPartnerWarn();
    if(e.code==="Escape")cancelPartnerWarn();
  }else if(state==="recruit"){
    if(e.code===KEYBINDS.recruit||e.code==="Enter")acceptRecruit(false);
    if(e.code===KEYBINDS.decline||e.code==="Escape")declineRecruit(false);
  }else if(state==="log"&&(e.code==="Escape"||e.code===KEYBINDS.interact))closeLog();
  else if(state==="settings"&&e.code==="Escape"){
    /* Escape cancels the delete confirmation first, settings second */
    if(deleteSaveConfirmOpen())closeDeleteSaveConfirm();
    else if(!$("freshConfirmScreen").classList.contains("hidden"))
      closeFreshConfirm();
    else closeSettings();
  }
  else if(state==="paused"&&e.code===KEYBINDS.pause)$("btnResume").click();
  if(["ArrowUp","ArrowDown","ArrowLeft","ArrowRight","Space"].indexOf(e.code)>=0)e.preventDefault();
});
window.addEventListener("keyup",function(e){keys[e.code]=false});
/* ---- multi-touch input: every finger is tracked by pointerId.
   The look-drag finger, the stick finger, button fingers and the
   dock finger can all be down at once without stealing each
   other's movement.
   Look-drag robustness (real-device report: the view sometimes
   stopped responding): a look drag used to start ONLY on the
   WebGL canvas, so any finger landing on a HUD element — the
   dock, the button column, the stick base while the stick was
   already held, the floating-stick zone, dead gaps in the HUD —
   was swallowed and the view never moved; a missed pointerup
   also left lookId stuck, blocking every later drag. Now:
   - any non-interactive surface starts a look drag at once,
   - a drag that starts on a button/dock/prompt becomes a look
     drag after a short threshold (the tap still fires first),
   - the newest finger wins the view, so a stuck lookId from a
     missed pointerup/cancel can never lock the camera,
   - every active pointer is tracked, so a finger still down
     after the look finger lifts takes over when it moves. */
var lookId=null,lastPX=0,lastPY=0;
var activePointers={};
var lookTargetYaw=null,lookTargetPitch=null,lookAppliedYaw=null,lookAppliedPitch=null;
function addLookDelta(dx,dy,scale){
  /* a stale sample (state change, heavy frame) must not snap the view */
  dx=clamp(dx,-240,240);dy=clamp(dy,-240,240);
  if(lookTargetYaw===null){lookTargetYaw=player.yaw;lookTargetPitch=player.pitch}
  var inv=SETTINGS.invertY?-1:1;
  /* mild acceleration on fast flicks, none on slow precise drags */
  var accel=1+Math.min(0.35,Math.hypot(dx,dy)/260);
  lookTargetYaw-=dx*scale*SETTINGS.sensitivity*accel;
  lookTargetPitch=clamp(lookTargetPitch-
    inv*dy*scale*SETTINGS.sensitivity*accel,-1.25,1.25);
}
function updateLook(dt){
  if(lookTargetYaw===null){
    lookTargetYaw=player.yaw;lookTargetPitch=player.pitch;
    lookAppliedYaw=player.yaw;lookAppliedPitch=player.pitch;return;
  }
  /* external yaw/pitch changes (checkpoint, doors, locker, boss
     intro) snap the target instead of being smoothed back */
  if(lookAppliedYaw!==null&&
     Math.abs(player.yaw-lookAppliedYaw)>0.0001)lookTargetYaw=player.yaw;
  if(lookAppliedPitch!==null&&
     Math.abs(player.pitch-lookAppliedPitch)>0.0001)
    lookTargetPitch=player.pitch;
  var k=fxReduced()?1:1-Math.exp(-dt/0.03);
  player.yaw+=(lookTargetYaw-player.yaw)*k;
  player.pitch+=(lookTargetPitch-player.pitch)*k;
  if(Math.abs(lookTargetYaw-player.yaw)<0.00005)player.yaw=lookTargetYaw;
  if(Math.abs(lookTargetPitch-player.pitch)<0.00005)
    player.pitch=lookTargetPitch;
  lookAppliedYaw=player.yaw;lookAppliedPitch=player.pitch;
}
var promptActionable=false,promptKind="",tapStart=null,promptPress=null;
var stickState={id:null,cx:0,cy:0};
var dockPress=null;
function setKnob(dx,dy){
  $("stickKnob").style.transform=
    "translate(calc(-50% + "+dx+"px),calc(-50% + "+dy+"px))";
}
function resetStick(){
  stickState.id=null;stickVec.x=0;stickVec.y=0;setKnob(0,0);
  var base=$("stickBase");
  base.classList.remove("active");
  base.style.left="";base.style.right="";base.style.top="";base.style.bottom="";
}
function clearInputs(){
  keys={};lookId=null;tapStart=null;promptPress=null;activePointers={};
  lookTargetYaw=null;lookTargetPitch=null;
  lookAppliedYaw=null;lookAppliedPitch=null;
  if(dockPress){clearTimeout(dockPress.timer);dockPress=null;
    document.querySelectorAll(".handSlot.pressing").forEach(function(el){
      el.classList.remove("pressing")})}
  resetStick();
  dashToggle=false;
  var d=$("btnDash");if(d)d.classList.remove("on");
}
function syncTouchUI(){
  var show=isTouch&&state==="playing";
  var key=(show?"1":"0")+(SETTINGS.stickFloat?"1":"0")+(isTouch?"1":"0");
  if(syncTouchUI._k===key)return; /* no DOM churn per frame */
  syncTouchUI._k=key;
  $("touchUI").classList.toggle("hidden",!show);
  $("stickZone").classList.toggle("hidden",!(show&&SETTINGS.stickFloat));
  document.body.classList.toggle("is-touch",isTouch);
}
function layoutRects(){
  /* Mirrors the CSS HUD exactly (same breakpoints, sizes and
     anchors), so the settings preview shows where things really
     land: landscape up to 700px tall (Duo open landscape is
     890x626) puts stick/buttons in the bottom corners beside the
     dock; portrait rides them above the measured dock height. */
  var v=viewSize(),land=v.w>v.h;
  var size=124*SETTINGS.stickSize;
  var dockHMeasured=(typeof measuredDockH!=="undefined"&&measuredDockH>8)?
    measuredDockH-8:0;
  var stickBaseBottom=land?14:(dockHMeasured||93)+20;
  var stick={
    x:SETTINGS.stickSide==="left"?16+SETTINGS.stickX:
      v.w-16-SETTINGS.stickX-size,
    y:v.h-(stickBaseBottom+SETTINGS.stickY)-size,
    w:size,h:size};
  var shortLand=land&&v.h<=700;
  /* CSS divides the base width by dockScale, so the visual
     width is the unscaled value here */
  var dockW=shortLand?Math.min(540,Math.max(300,v.w-318)):
    (!land&&v.w<=760?v.w-12:Math.min(540,v.w-12));
  var dockH=dockHMeasured||((shortLand?76:
    (!land&&v.h<=720?72:93))*SETTINGS.dockScale);
  var dock={x:v.w/2+SETTINGS.dockX-dockW/2,
    y:v.h-8-SETTINGS.dockY-dockH,w:dockW,h:dockH};
  /* stamina bar rides just above the dock, centred on it */
  var stamW=(shortLand?Math.min(190,v.w*0.24):
    (!land&&v.w<=760?Math.min(170,v.w*0.38):Math.min(230,v.w*0.54)))*
    SETTINGS.stamScale;
  var stamH=6*SETTINGS.stamScale;
  /* bottom-centre origin: grows up/out from just above the dock */
  var stamina={x:v.w/2+SETTINGS.dockX+SETTINGS.stamX-stamW/2,
    y:dock.y-10+SETTINGS.stamY-stamH,w:stamW,h:stamH};
  /* button column: landscape 90 wide, 58+50+50+two 8px gaps;
     portrait 94 wide (88 under 400px), 66+56+56+two 11px gaps
     (60+52+52 on short portrait) */
  var btnW=(shortLand?90:(v.w<=400?88:94))*SETTINGS.btnScale;
  var btnH=(shortLand?174:(!land&&v.h<=720?186:200))*SETTINGS.btnScale;
  var btnBottom=shortLand?14:(dockHMeasured||93)+20;
  /* bottom corner origin (right, or left when the stick is right):
     the anchored corner stays put while the column grows */
  var buttons={x:(SETTINGS.stickSide==="left"?v.w-18-btnW:18)+SETTINGS.btnX,
    y:v.h-btnBottom-btnH+SETTINGS.btnY,w:btnW,h:btnH};
  var promptW=shortLand?Math.min(480,v.w*0.52):
    (!land&&v.w<=760?Math.min(480,v.w-28):Math.min(560,v.w-24));
  var promptH=48,prompt;
  if(!land&&v.w<=760)
    prompt={x:v.w/2-promptW/2,y:124,w:promptW,h:promptH};
  else if(shortLand)
    prompt={x:v.w/2-promptW/2,
      y:v.h-((dockHMeasured||76)+28+SETTINGS.dockY)-promptH,w:promptW,h:promptH};
  else
    prompt={x:v.w/2-promptW/2,y:v.h-v.h*0.23-promptH,w:promptW,h:promptH};
  /* objective anchor matches the CSS --obj-top: 26px on wide
     landscape, 88px (below the icon row) on portrait / narrow
     landscape; width cap keeps it clear of icons and corner */
  var objTop=(!land||v.w<=820)?88:26;
  /* CSS likewise divides the objective width cap by objScale */
  var objW=!land?Math.min(v.w-196,620):
    (v.w<=820?Math.min(430,v.w-190):
      Math.min(400,Math.max(190,v.w-570)));
  /* top-centre origin: grows down/out from its top edge */
  var objective={x:(!land?v.w/2-72:v.w/2)+SETTINGS.objX-objW/2,
    y:objTop+SETTINGS.objY,w:objW,h:30*SETTINGS.objScale};
  /* icon row sits a case-width inside the corner (26px), not
     flush against the physical edge */
  /* top-left origin: grows right/down from the case-safe corner */
  var topBtns={x:26+SETTINGS.topX,y:26+SETTINGS.topY,
    w:216*SETTINGS.topScale,h:48*SETTINGS.topScale};
  return{v:v,land:land,size:size,stickBaseBottom:stickBaseBottom,
    stick:stick,dock:dock,stamina:stamina,buttons:buttons,
    prompt:prompt,objective:objective,topBtns:topBtns};
}
function rectsOverlap(a,b,pad){
  pad=pad||4;
  return a.x<b.x+b.w+pad&&a.x+a.w+pad>b.x&&
         a.y<b.y+b.h+pad&&a.y+a.h+pad>b.y;
}
function clampLayoutSettings(changed){
  var r=layoutRects(),v=r.v;
  /* stick: inside the screen, clear of the opposite button column
     and the top HUD */
  SETTINGS.stickX=clamp(SETTINGS.stickX,0,
    Math.max(0,v.w-118-r.size-16));
  /* also keep the stick top below the icon row / objective:
     at max size + max raise on a short landscape screen it
     otherwise covers the pause button */
  SETTINGS.stickY=clamp(SETTINGS.stickY,0,Math.max(0,Math.min(
    v.h-64-r.size-r.stickBaseBottom,
    (r.land?0.40:0.46)*v.h-r.stickBaseBottom,
    v.h-(r.land?140:104)-r.size-r.stickBaseBottom)));
  /* dock: fully inside the safe area, below the objective */
  SETTINGS.dockX=clamp(SETTINGS.dockX,
    -(v.w/2-r.dock.w/2-6),v.w/2-r.dock.w/2-6);
  if(v.w/2-r.dock.w/2-6<0)SETTINGS.dockX=0;
  SETTINGS.dockY=clamp(SETTINGS.dockY,0,
    Math.max(0,v.h-r.dock.h-76));
  /* resolve overlaps by moving the element that was just changed;
     the other one (and the prompt/buttons) stays put */
  for(var i=0;i<90;i++){
    r=layoutRects();
    var dockHit=rectsOverlap(r.dock,r.prompt)||
      (isTouch&&(rectsOverlap(r.dock,r.stick)||
        rectsOverlap(r.dock,r.buttons)));
    if(!dockHit)break;
    if(changed==="stick"){
      if(SETTINGS.stickY<240){SETTINGS.stickY+=8;continue}
      if(SETTINGS.stickX>0){SETTINGS.stickX=Math.max(0,SETTINGS.stickX-8);continue}
      break;
    }
    if(SETTINGS.dockY>0){SETTINGS.dockY=Math.max(0,SETTINGS.dockY-8);continue}
    if(Math.abs(SETTINGS.dockX)>0){
      SETTINGS.dockX-=Math.sign(SETTINGS.dockX)*
        Math.min(8,Math.abs(SETTINGS.dockX));continue;
    }
    /* dock cannot move further: move the stick out of its way */
    if(isTouch&&rectsOverlap(r.dock,r.stick)){
      if(SETTINGS.stickX>0){SETTINGS.stickX=Math.max(0,SETTINGS.stickX-8);continue}
      if(SETTINGS.stickY<240){SETTINGS.stickY+=8;continue}
    }
    break;
  }
  /* movable HUD pieces: fully on screen, and never into the
     top-right system corner (time / signal / inner camera) */
  r=layoutRects();
  function clampPiece(rect,keyX,keyY,minX,minY){
    var dx=clamp(rect.x,minX,Math.max(minX,v.w-6-rect.w))-rect.x;
    var dy=clamp(rect.y,minY,Math.max(minY,v.h-6-rect.h))-rect.y;
    if(rect.y+dy<104&&rect.x+dx+rect.w>v.w-96)
      dx=(v.w-96-rect.w)-rect.x;
    SETTINGS[keyX]+=dx;SETTINGS[keyY]+=dy;
  }
  clampPiece(r.topBtns,"topX","topY",14,14);
  r=layoutRects();clampPiece(r.objective,"objX","objY",6,6);
  r=layoutRects();clampPiece(r.buttons,"btnX","btnY",6,6);
  r=layoutRects();clampPiece(r.stamina,"stamX","stamY",6,6);
}
var measuredDockH=0;
function measureDockHeight(){
  var bar=$("selectedBar");
  if(!bar||!bar.offsetHeight)return;
  var h=Math.ceil(bar.offsetHeight*SETTINGS.dockScale)+8;
  if(Math.abs(h-measuredDockH)>1){
    measuredDockH=h;
    document.documentElement.style.setProperty("--dock-h",h+"px");
  }
}
function applyStickSettings(changed){
  clampLayoutSettings(changed);
  var root=document.documentElement.style;
  root.setProperty("--stick-size",Math.round(124*SETTINGS.stickSize)+"px");
  root.setProperty("--stick-x",SETTINGS.stickX+"px");
  root.setProperty("--stick-y",SETTINGS.stickY+"px");
  root.setProperty("--stick-opacity",SETTINGS.stickOpacity);
  root.setProperty("--dock-x",SETTINGS.dockX+"px");
  root.setProperty("--dock-y",SETTINGS.dockY+"px");
  root.setProperty("--dock-scale",SETTINGS.dockScale);
  root.setProperty("--dock-opacity",SETTINGS.dockOpacity);
  root.setProperty("--top-x",SETTINGS.topX+"px");
  root.setProperty("--top-y",SETTINGS.topY+"px");
  root.setProperty("--obj-x",SETTINGS.objX+"px");
  root.setProperty("--obj-y",SETTINGS.objY+"px");
  root.setProperty("--btn-x",SETTINGS.btnX+"px");
  root.setProperty("--btn-y",SETTINGS.btnY+"px");
  root.setProperty("--stam-x",SETTINGS.stamX+"px");
  root.setProperty("--stam-y",SETTINGS.stamY+"px");
  root.setProperty("--top-scale",SETTINGS.topScale);
  root.setProperty("--obj-scale",SETTINGS.objScale);
  root.setProperty("--btn-scale",SETTINGS.btnScale);
  root.setProperty("--stam-scale",SETTINGS.stamScale);
  document.body.classList.toggle("stick-right",SETTINGS.stickSide==="right");
  measureDockHeight();
  syncTouchUI();
}
/* track every finger from the capture phase, before any control
   claims it: this is what lets a drag starting anywhere become a
   look drag, and what heals a missed pointerup */
window.addEventListener("pointerdown",function(e){
  activePointers[e.pointerId]={x:e.clientX,y:e.clientY};
},true);
function forgetPointer(e){delete activePointers[e.pointerId]}
window.addEventListener("pointerup",forgetPointer,true);
window.addEventListener("pointercancel",forgetPointer,true);
function beginLook(e,withTap){
  lookId=e.pointerId;
  lastPX=e.clientX;lastPY=e.clientY;
  tapStart=withTap?{id:e.pointerId,t:Date.now(),x:e.clientX,y:e.clientY,
    type:e.pointerType,locked:!!document.pointerLockElement}:null;
  if(promptPress&&promptPress.id===e.pointerId)promptPress=null;
}
/* the centre guide pill is a big tappable button (調べる), but a
   drag that starts on it becomes a look drag instead of dying */
$("prompt").addEventListener("pointerdown",function(e){
  if(state!=="playing"||!promptActionable)return;
  e.preventDefault();e.stopPropagation();initAudio();
  promptPress={id:e.pointerId,t:Date.now(),x:e.clientX,y:e.clientY};
});
renderer.domElement.addEventListener("pointerdown",function(e){
  if(state!=="playing")return;
  initAudio();
  beginLook(e,true); /* newest finger wins, even over a stuck lookId */
  if(e.pointerType==="mouse"&&window.matchMedia("(pointer:fine)").matches&&
     !document.pointerLockElement&&e.button===0){
    var p=renderer.domElement.requestPointerLock&&renderer.domElement.requestPointerLock();
    if(p&&p.catch)p.catch(function(){});
  }
  try{renderer.domElement.setPointerCapture(e.pointerId)}catch(err){}
});
/* HUD dead areas (dock gaps, button-column gaps, the stick base or
   floating-stick zone while the stick is already held, ...) start a
   look drag too instead of swallowing the finger. Interactive
   elements keep their tap and convert on drag in pointermove. */
window.addEventListener("pointerdown",function(e){
  if(state!=="playing"||e.pointerId===lookId)return;
  if(e.pointerId===stickState.id)return;
  var t=e.target;
  if(!t||t===renderer.domElement)return;
  if(t.closest&&t.closest("button,input,select,textarea,a"))return;
  initAudio();
  beginLook(e,false);
});
window.addEventListener("pointermove",function(e){
  if(promptPress&&e.pointerId===promptPress.id&&
     Math.hypot(e.clientX-promptPress.x,e.clientY-promptPress.y)>18){
    var pp0=promptPress;
    beginLook(e,false);
    /* apply the drag past the threshold at once, so a fast flick
       starting on the prompt is not swallowed */
    if(state==="playing")addLookDelta(e.clientX-pp0.x,e.clientY-pp0.y,0.0042);
  }
  if(state!=="playing"){
    /* keep the anchor fresh while a popup/pause interrupts a drag,
       so resuming never snaps the view */
    if(e.pointerId===lookId){lastPX=e.clientX;lastPY=e.clientY}
    return;
  }
  /* a finger that started on a button/dock, or one still down after
     the look finger lifted, takes over the view once it drags */
  if(lookId===null&&e.pointerId!==stickState.id){
    var ap=activePointers[e.pointerId];
    if(ap&&Math.hypot(e.clientX-ap.x,e.clientY-ap.y)>16){
      beginLook(e,false);
      /* apply the drag past the threshold at once, so a fast flick
         starting on a button/dock is not swallowed */
      addLookDelta(e.clientX-ap.x,e.clientY-ap.y,0.0042);
      return;
    }
  }
  /* a mouse look drag whose button-up was missed ends here */
  if(e.pointerType==="mouse"&&e.pointerId===lookId&&
     !document.pointerLockElement&&e.buttons===0){
    lookId=null;tapStart=null;return;
  }
  /* coalesced events: high-rate touch/mouse samples between frames
     are all consumed, none dropped */
  var evs=(e.getCoalescedEvents&&e.getCoalescedEvents())||[];
  if(!evs.length)evs=[e];
  if(document.pointerLockElement===renderer.domElement){
    var mx=0,my=0;
    evs.forEach(function(ev){mx+=ev.movementX||0;my+=ev.movementY||0});
    addLookDelta(mx,my,0.0022);
  }else if(e.pointerId===lookId){
    evs.forEach(function(ev){
      addLookDelta(ev.clientX-lastPX,ev.clientY-lastPY,0.0042);
      lastPX=ev.clientX;lastPY=ev.clientY;
    });
  }
});
function endLookPointer(e,cancelled){
  if(promptPress&&e.pointerId===promptPress.id){
    var pp=promptPress;promptPress=null;
    if(!cancelled&&state==="playing"&&promptActionable&&
       Date.now()-pp.t<=450&&
       Math.hypot(e.clientX-pp.x,e.clientY-pp.y)<=18)tryInteract();
    return;
  }
  if(e.pointerId!==lookId)return;
  lookId=null;
  var tap=tapStart;tapStart=null;
  if(cancelled||!tap||tap.id!==e.pointerId)return;
  /* short centre tap = 調べる; drags and long presses never fire it */
  if(state!=="playing"||!promptActionable)return;
  if(Date.now()-tap.t>320)return;
  if(Math.hypot(e.clientX-tap.x,e.clientY-tap.y)>14)return;
  if(tap.type==="mouse"&&!tap.locked)return;
  if(!tap.locked){
    var pr=$("prompt").getBoundingClientRect();
    var onPrompt=e.clientX>=pr.left-24&&e.clientX<=pr.right+24&&
                 e.clientY>=pr.top-24&&e.clientY<=pr.bottom+24;
    var cx=e.clientX/window.innerWidth,cy=e.clientY/window.innerHeight;
    var centre=cx>=0.22&&cx<=0.78&&cy>=0.18&&cy<=0.76;
    if(!onPrompt&&!centre)return;
  }
  tryInteract();
}
window.addEventListener("pointerup",function(e){endLookPointer(e,false)});
window.addEventListener("pointercancel",function(e){endLookPointer(e,true)});

/* ---- stick: fixed home position, or floating (appears where the
   thumb lands in its half of the screen, clamped clear of the
   dock, the button column and the top HUD) ---- */
function stickSizePx(){return 124*SETTINGS.stickSize}
function clampStickCentre(x,y){
  var size=stickSizePx(),v=viewSize();
  var dockReserve=v.h>v.w?118:84;
  var minX=size/2+6,maxX=v.w-size/2-6;
  if(SETTINGS.stickSide==="left")maxX=Math.min(maxX,v.w-112-size/2);
  else minX=Math.max(minX,112+size/2);
  if(maxX<minX){var mid=(minX+maxX)/2;minX=maxX=mid}
  return{x:clamp(x,minX,maxX),
         y:clamp(y,Math.max(size/2+6,v.h*0.3),v.h-dockReserve-size/2)};
}
function stickMove(e){
  var size=stickSizePx(),max=size*0.34;
  var dx=e.clientX-stickState.cx,dy=e.clientY-stickState.cy;
  var len=Math.hypot(dx,dy);
  var kx=dx,ky=dy;
  if(len>max){kx*=max/len;ky*=max/len}
  setKnob(kx,ky);
  var m=clamp(len/max,0,1),dead=SETTINGS.stickDead;
  var mapped=m<=dead?0:clamp((m-dead)/(1-dead)*SETTINGS.stickSens,0,1);
  if(len>0.001){stickVec.x=dx/len*mapped;stickVec.y=dy/len*mapped}
  else{stickVec.x=0;stickVec.y=0}
}
function startStick(e,centre){
  if(state!=="playing"||stickState.id!==null)return;
  e.preventDefault();e.stopPropagation();initAudio();
  var base=$("stickBase"),size=stickSizePx();
  stickState.id=e.pointerId;stickState.cx=centre.x;stickState.cy=centre.y;
  if(SETTINGS.stickFloat){
    base.style.left=(centre.x-size/2)+"px";base.style.right="auto";
    base.style.top=(centre.y-size/2)+"px";base.style.bottom="auto";
  }
  base.classList.add("active");
  try{base.setPointerCapture(e.pointerId)}catch(err){}
  stickMove(e);
}
$("stickBase").addEventListener("pointerdown",function(e){
  if(SETTINGS.stickFloat){startStick(e,clampStickCentre(e.clientX,e.clientY));return}
  var r=$("stickBase").getBoundingClientRect();
  startStick(e,{x:r.left+r.width/2,y:r.top+r.height/2});
});
$("stickZone").addEventListener("pointerdown",function(e){
  startStick(e,clampStickCentre(e.clientX,e.clientY));
});
window.addEventListener("pointermove",function(e){
  if(e.pointerId===stickState.id)stickMove(e);
});
function endStick(e){
  if(e.pointerId===stickState.id)resetStick();
}
window.addEventListener("pointerup",endStick);
window.addEventListener("pointercancel",endStick);

function bindBtn(id,fn){
  $(id).addEventListener("pointerdown",function(e){
    e.preventDefault();e.stopPropagation();initAudio();fn();
  });
}
bindBtn("btnInteract",function(){if(state==="playing")tryInteract()});
bindBtn("btnDash",function(){
  dashToggle=!dashToggle;$("btnDash").classList.toggle("on",dashToggle);
});
bindBtn("btnHide",function(){if(state==="playing")toggleHide()});
bindBtn("btnDeploy",function(){toggleDeploy()});
function toggleFlashlight(){
  player.flashOn=!player.flashOn;
  toast(player.flashOn?t("懐中電灯 ON"):t("懐中電灯 OFF（見つかりにくい）"),1.6);
}
bindBtn("btnFlash",function(){if(state==="playing")toggleFlashlight()});

/* dock: tap = that one monster, long-press = ability detail.
   A little finger jitter must not cancel the tap, and the detail
   stays readable after the finger lifts (then shrinks/fades). */
$("handDock").addEventListener("pointerdown",function(e){
  var slot=e.target.closest(".handSlot");if(!slot||dockPress)return;
  e.preventDefault();e.stopPropagation();initAudio();
  if(state!=="playing")return;
  slot.classList.add("pressing");
  var press={slot:+slot.getAttribute("data-slot"),id:e.pointerId,el:slot,
    long:false,cancelled:false,x:e.clientX,y:e.clientY,timer:null};
  press.timer=setTimeout(function(){
    if(dockPress===press&&!press.cancelled){
      press.long=true;
      if(navigator.vibrate)navigator.vibrate(12);
      longPressSlot(press.slot);
    }
  },420);
  dockPress=press;
});
window.addEventListener("pointermove",function(e){
  if(!dockPress||e.pointerId!==dockPress.id||dockPress.long)return;
  if(Math.hypot(e.clientX-dockPress.x,e.clientY-dockPress.y)>26){
    dockPress.cancelled=true;clearTimeout(dockPress.timer);
    dockPress.el.classList.remove("pressing");
  }
});
function endDockPress(e,cancelled){
  if(!dockPress||e.pointerId!==dockPress.id)return;
  var press=dockPress;dockPress=null;
  clearTimeout(press.timer);
  press.el.classList.remove("pressing");
  if(press.long){showDetailPanel(false);refreshSelectedUI();return}
  if(!cancelled&&!press.cancelled&&state==="playing"){
    hideDetailPanel();tapSlot(press.slot);
  }
}
window.addEventListener("pointerup",function(e){endDockPress(e,false)});
window.addEventListener("pointercancel",function(e){endDockPress(e,true)});
$("selectedBar").addEventListener("contextmenu",function(e){e.preventDefault()});
function startFreshSelected(){
  if(selectedModeKey()==="strongest"){
    /* ability selection first: backing out must keep the progress */
    renderStrongestSelection();
    $("strongestScreen").classList.remove("hidden");
    return;
  }
  /* clear only this mode's progress; other modes keep theirs */
  if(saveData&&saveData.progressByMode)
    saveData.progressByMode[selectedModeKey()]=null;
  startGame(0,true);
}
$("btnContinue").addEventListener("click",function(){
  var prog=progressForMode(selectedModeKey());
  if(!prog)return;
  if(runActive)writeSave(false);
  prog=progressForMode(selectedModeKey());
  applyProgress(prog);
  startGame(prog.stage,false);
  subIdx=Math.min(prog.subIdx||0,(SUBROUTES[stage]||[]).length);
  applySubObjective();
  restoreLeftPartnerVisual();
  autosave();
});
$("btnStart").addEventListener("click",function(){
  initAudio();
  var prog=progressForMode(selectedModeKey());
  if(!prog){startFreshSelected();return}
  /* gentle confirm, only when this mode actually has progress */
  $("freshConfirmBody").textContent=
    tf("{mode}の続きを消して、最初から始める？他のモードの続きは消えないよ。",
      {mode:modeLabel(selectedModeKey())});
  $("freshConfirmScreen").classList.remove("hidden");
  $("btnFreshCancel").focus();
});
function closeFreshConfirm(){
  $("freshConfirmScreen").classList.add("hidden");
}
$("btnFreshCancel").addEventListener("click",closeFreshConfirm);
$("freshConfirmScreen").addEventListener("click",function(e){
  if(e.target===$("freshConfirmScreen"))closeFreshConfirm();
});
$("btnFreshConfirm").addEventListener("click",function(){
  closeFreshConfirm();
  startFreshSelected();
});
[["btnModeParty","party"],["btnModeHard","partyHard"],
 ["btnModeSlime","slime"],["btnModeStrongest","strongest"]
].forEach(function(cfg){
  var btn=$(cfg[0]);
  if(!btn)return;
  btn.addEventListener("click",function(){
    if(!modeUnlocked(cfg[1]))return;
    initAudio();
    setSelectedMode(cfg[1]);
    refreshTitleSaveUI();
    writeSave(false);
  });
});
/* strongest ability selection: four preselected, tap to toggle, at
   most four; shown before a strongest run starts */
function renderStrongestSelection(){
  var box=$("strongestAbilities");
  $("strongestCount").textContent=
    tf("選択中 {n} / 4",{n:strongestAbilities.length});
  var icons={speed:"⚡",stamina:"✚",light:"☀",warn:"◎",range:"◉",
    calm:"☾",earguard:"👂",triple:"⚔",nare:"●"};
  box.innerHTML=Object.keys(ABILITIES).filter(function(a){return a!=="earguard"}).map(function(a){
    var on=strongestAbilities.indexOf(a)>=0;
    var short=t(ABILITIES[a].short).replace(/^\S+\s*/,"");
    return '<button type="button" class="strongestAb'+(on?" on":"")+
      '" data-strongest-ab="'+a+'" aria-pressed="'+on+'">'+
      '<span class="strongestAbIcon" aria-hidden="true">'+icons[a]+'</span>'+
      "<b>"+esc(abName(a))+"</b><span>"+esc(short)+"</span></button>";
  }).join("");
  box.querySelectorAll("[data-strongest-ab]").forEach(function(btn){
    btn.addEventListener("click",function(){
      var a=btn.getAttribute("data-strongest-ab");
      var i=strongestAbilities.indexOf(a);
      if(i>=0)strongestAbilities.splice(i,1);
      else if(strongestAbilities.length<4)strongestAbilities.push(a);
      else{toast("特性は4つまで。どれか外してね。",2.2);return}
      initAudio();SFX.pickup();
      renderStrongestSelection();
      writeSave(false);
    });
  });
}
$("btnStrongestBack").addEventListener("click",function(){
  $("strongestScreen").classList.add("hidden");
});
$("btnStrongestStart").addEventListener("click",function(){
  $("strongestScreen").classList.add("hidden");
  if(saveData&&saveData.progressByMode)
    saveData.progressByMode[selectedModeKey()]=null;
  startGame(0,true);
});
$("btnSlimeModeClose").addEventListener("click",function(){
  $("slimeModePopup").classList.add("hidden");
});
/* true-end bonus: pet the big title slime for short lines */
var SLIME_PET_LINES=[
  "ぷにっ！","約束、守れたね！","朝の光、あったかいね。",
  "病院のみんな、見送ってくれたね。","培養槽の音、まだ覚えてる。",
  "怖かったけど、楽しかった。","また一緒に歩こうね。",
  "ぷるん。今日はいい天気。","あの廊下、長かったね。",
  "ずっとそばにいてくれて、ありがとう。","なでなで、うれしい。",
  "帰り道、寄り道しよう。","手術室の光、まぶしかったね。",
  "院長室の絨毯、ふかふかだった。","霊安室は、さむかったね……。",
  "納棺師さん、しれっとついてきてるね。",
  "また病院に行く？　ぼくは一緒だよ。","今日も、約束だよ。",
  "咆哮の赤い円、気をつけてね。",
  "合体した子たち、頼りになるね。"
];
var SLIME_PET_LINES_STRONGEST=[
  "最強スライム、かっこよかった？",
  "ぼくが、まもるから。いつでもね。",
  "咆哮も呪いも、へいきだったね！",
  "青い光、まだぷるぷるしてるよ。"
];
var petLineIdx=0,petDrag=null;
function petTitleSlime(){
  var wrap=$("titleSlimeWrap");
  wrap.classList.remove("petting");
  void wrap.offsetWidth;
  wrap.classList.add("petting");
  var lines=SLIME_PET_LINES.slice();
  if(strongestCleared)lines=lines.concat(SLIME_PET_LINES_STRONGEST);
  petLineIdx=(petLineIdx+1+((Math.random()*3)|0))%lines.length;
  $("titleSlimeBubble").textContent=t(lines[petLineIdx]);
  titlePetCount++;
  if(titlePetCount>=5&&!slimeModeUnlocked){
    slimeModeUnlocked=true;
    refreshModeUI();
    $("slimeModePopup").classList.remove("hidden");
  }
  writeSave(false);
  initAudio();
  tone(620+Math.random()*220,0.16,"sine",0.05,880);
  setTimeout(function(){wrap.classList.remove("petting")},580);
}
(function(){
  var wrap=$("titleSlimeWrap");
  wrap.addEventListener("pointerdown",function(e){
    if(!trueEndCleared||state!=="title")return;
    e.preventDefault();
    /* keep receiving moves while stroking, even off the slime's edge */
    try{wrap.setPointerCapture(e.pointerId)}catch(err){}
    petDrag={id:e.pointerId,x:e.clientX,y:e.clientY,acc:0};
    petTitleSlime();
  });
  wrap.addEventListener("keydown",function(e){
    if(!trueEndCleared||state!=="title")return;
    if(e.key==="Enter"||e.key===" "){e.preventDefault();petTitleSlime()}
  });
  wrap.addEventListener("pointermove",function(e){
    if(!petDrag||e.pointerId!==petDrag.id)return;
    petDrag.acc+=Math.hypot(e.clientX-petDrag.x,e.clientY-petDrag.y);
    petDrag.x=e.clientX;petDrag.y=e.clientY;
    if(petDrag.acc>52){petDrag.acc=0;petTitleSlime()}
  });
  ["pointerup","pointercancel"].forEach(function(ev){
    wrap.addEventListener(ev,function(){petDrag=null});
  });
})();
$("btnRetry").addEventListener("click",function(){
  var keepSub=subIdx;startGame(stage);
  subIdx=Math.min(keepSub,(SUBROUTES[stage]||[]).length);
  applySubObjective();
});
$("btnResume").addEventListener("click",function(){
  state="playing";$("pauseScreen").classList.add("hidden");
});
$("btnRestart").addEventListener("click",function(){startGame(stage)});
$("btnToTitle").addEventListener("click",function(){
  if(runActive)writeSave(false);
  runActive=false;
  state="title";resetWorldForStage(0);setStage(0,false);
  placeAtCheckpoint();
  $("pauseScreen").classList.add("hidden");$("hud").classList.add("hidden");
  $("touchUI").classList.add("hidden");$("titleScreen").classList.remove("hidden");
  refreshTitleSaveUI();
  if(document.exitPointerLock)document.exitPointerLock();
});
function pauseGame(){
  clearInputs();
  if(state!=="playing")return;
  state="paused";
  $("pauseObjective").textContent=tf("目的：{obj}",{obj:t($("objectiveText").dataset.ja||STAGES[stage].obj)});
  $("pauseScreen").classList.remove("hidden");
  if(document.exitPointerLock)document.exitPointerLock();
}
$("btnPause").addEventListener("click",pauseGame);
$("btnMute").addEventListener("click",function(){
  SETTINGS.mute=!SETTINGS.mute;muted=SETTINGS.mute;
  $("btnMute").textContent=muted?"🔇":"🔊";
  if(master)master.gain.value=muted?0:0.9;
  autosave();
});
var viewportRaf=0,viewportSettleT=0;
function scheduleViewport(){
  isTouch=computeTouch();
  document.body.classList.toggle("is-touch",isTouch);
  /* coalesce the resize burst into one cheap update per frame,
     and one settled update (buffer resize, layout clamps, dock
     rebuild) once the size stops moving — rotation, Duo
     open/close and URL-bar show/hide all land here */
  if(!viewportRaf){
    viewportRaf=requestAnimationFrame(function(){
      viewportRaf=0;applyViewport(false);syncTouchUI();
    });
  }
  clearTimeout(viewportSettleT);
  viewportSettleT=setTimeout(function(){
    applyViewport(true);applyStickSettings();syncTouchUI();
    if(typeof clock!=="undefined")clock.getDelta();
    var ed=$("layoutEditScreen");
    if(ed&&ed.classList.contains("open"))renderLayoutEditor();
    else if(!$("settingsScreen").classList.contains("hidden"))
      updateStickPreview();
  },120);
}
window.addEventListener("resize",scheduleViewport);
window.addEventListener("orientationchange",function(){
  clearInputs();scheduleViewport();
  setTimeout(scheduleViewport,120);setTimeout(scheduleViewport,420);
});
if(window.visualViewport){
  window.visualViewport.addEventListener("resize",scheduleViewport);
}
document.addEventListener("visibilitychange",function(){
  if(document.hidden){clearInputs()}
  else{resumeAudio();if(typeof clock!=="undefined")clock.getDelta();
    scheduleViewport()}
});
window.addEventListener("pageshow",function(){resumeAudio();scheduleViewport()});
window.addEventListener("blur",function(){clearInputs()});
document.addEventListener("contextmenu",function(e){
  if(isTouch||(e.target.closest&&
     e.target.closest("#game,#hud,#touchUI,#titleScreen")))e.preventDefault();
});
document.addEventListener("gesturestart",function(e){e.preventDefault()});
$("game").addEventListener("dblclick",function(e){e.preventDefault()});

/* ================= ACTIONS ================= */
function nearestLocker(){
  var best=null,bd=1.7;
  lockers.forEach(function(l){
    var d=Math.hypot(player.x-l.x,player.z-l.z);
    if(d<bd){bd=d;best=l}
  });
  return best;
}
function toggleHide(){
  if(player.hiding){
    player.hiding=false;$("hideOverlay").style.opacity=0;SFX.locker();
    toast("ロッカーから出た。",1.6);return;
  }
  var l=nearestLocker();
  if(l){
    player.hiding=true;player.crouch=false;
    player.x=l.x;player.z=l.z;
    player.yaw=Math.atan2(-l.fx,-l.fz);
    $("hideOverlay").style.opacity=1;SFX.locker();
    toast("ロッカーに隠れた。足音が遠ざかるまで待とう。",2.6);
  }else{
    player.crouch=!player.crouch;
    toast(player.crouch?"しゃがんだ。見つかりにくいが、移動は遅い。":"立ち上がった。",1.8);
  }
}
function atAltar(){return nearestAltarDist()<2.8}
function inSafeZone(){return nearestAltarDist()<SAFE_R}
var CULTURE_ROOMS=[ /* the room each culture tank stands in */
  {x1:-12,x2:-2,z1:3,z2:14},      /* 病棟エリア・ナースステーション */
  {x1:36,x2:44,z1:3,z2:14},       /* 手術エリア・滅菌室 */
  {x1:52,x2:60,z1:2.5,z2:14},     /* 院長室エリア・秘書室 */
  {x1:28,x2:34,z1:55,z2:64}];     /* 地下霊安室エリア・入口脇 */
function inCultureRoom(){
  return CULTURE_ROOMS.some(function(r){
    return player.x>r.x1&&player.x<r.x2&&player.z>r.z1&&player.z<r.z2;
  });
}
function safeMon(){
  for(var i=0;i<party.length;i++){
    var m=party[i];
    if(m.deployed&&!m.leftParty&&!(m.stunT>0)&&!m.resting&&Math.hypot(player.x-m.homeX,player.z-m.homeZ)<=safeRange(m))return m;
  }
  return null;
}
function playerSafe(){
  if(safeCacheFrame===frameNo)return safeCache;
  safeCache=inSafeZone()||!!safeMon();
  safeCacheFrame=frameNo;
  return safeCache;
}
function deployedNareInRange(){
  for(var i=0;i<party.length;i++){
    var m=party[i];
    if(m.species==="なれのはて"&&m.deployed&&!m.resting&&
       Math.hypot(player.x-m.homeX,player.z-m.homeZ)<=monRange(m))return m;
  }
  return null;
}
function nearStairDoor(){
  return player.x>34.4&&player.x<37.6&&player.z>-3.7&&player.z<-1.6;
}
function nearMorgueDoor(){
  return player.x<30.4&&player.x>27.4&&player.z>49.8&&player.z<54.2;
}
function useStairDoor(){
  if(!gameCleared){
    SFX.clunk();shakeT=fxReduced()?0:0.12;
    toast("開かない。鍵穴もない。",1.8);return;
  }
  initAudio();SFX.door();
  recallAll();clearRecruitQueue();
  player.x=30;player.z=52;player.yaw=-Math.PI/2;player.pitch=0;
  camera.position.set(player.x,1.62,player.z);
  setStage(hiddenClear?14:12,false);
  if(!hiddenClear)activateStageEnemies(12);
  pokeDock();pokeObjective(5);
  toast("地下・霊安室。",2.6);
}
function useMorgueDoor(){
  if(!doorMorgue.open){SFX.clunk();toast("閉まっている。",1.8);return}
  initAudio();SFX.door();
  recallAll();clearRecruitQueue();
  player.x=36;player.z=-1.7;player.yaw=0;player.pitch=0;
  camera.position.set(player.x,1.62,player.z);
  setStage(11,false);pokeDock();pokeObjective(5);
  toast("手術エリアに戻った。",2.4);
}
function tryInteract(){
  if(player.hiding){toggleHide();return}
  if(canLeaveHospital()){startLeaveHospital();return}
  if(nearVaccine()){useVaccine();return}
  var doc=nearestDoc();
  if(doc){readDoc(doc);return}
  if(nearStairDoor()){useStairDoor();return}
  if(nearMorgueDoor()){useMorgueDoor();return}
  var altarDist=nearestAltarDist();
  if(altarDist<1.7){openParty("altar");return} /* the fluid itself: fusion */
  var talkStandby=nearestStandby();
  if(talkStandby){openSwap(talkStandby);return}
  if(atAltar()){openParty("altar");return}
  if(deployedNareInRange()){openParty("nare");return}
  if(nearestLocker()){toggleHide();return}
}
function activateStageEnemies(n){
  enemies.forEach(function(e){
    if(e.def.stage===n&&!e.active)activateEnemy(e);
  });
}
var altar1BeatDone=false;
function advanceSub(){
  var sub=subActive();if(!sub)return;
  if(sub.ev==="altar1"&&!slimeMode&&!fusionDone){
    /* arriving is not fusing: the mission stays until a fusion
       actually succeeds (noteFusionSuccess completes it) */
    if(!altar1BeatDone){altar1BeatDone=true;runSubEvent(sub.ev)}
    return;
  }
  runSubEvent(sub.ev);
  subIdx++;stageTime=0;
  applySubObjective();
  autosave();
}
/* can any pair in the current party actually fuse right now?
   Mirrors doFusion's refusals (nokanshi, restored partner, locked
   or already-owned boss recipe) so the mission gate below never
   demands a fusion the party cannot perform. */
function fusionPossible(){
  var mons=party.filter(function(m){return !m.leftParty});
  for(var i=0;i<mons.length;i++)for(var j=i+1;j<mons.length;j++){
    var a=mons[i],b=mons[j];
    if(a.species==="夜の納棺師"||b.species==="夜の納棺師")continue;
    if((a.partner&&a.restored)||(b.partner&&b.restored))continue;
    var recipe=typeof recipeKind==="function"?recipeKind(a,b):null;
    if(recipe){
      var rec=BOSS_RECIPES[recipe];
      if(rec&&(!rec.unlocked()||ownsSpeciesName(rec.name)))continue;
    }
    return true;
  }
  return false;
}
var altarGateWarned=false,altarGateSkipPending=false;
function checkStageArrival(){
  var sub=subActive();
  if(sub){
    if(Math.hypot(player.x-sub.x,player.z-sub.z)<=2.6)advanceSub();
    /* The displayed mission is the gate: while 「培養液で合体して
       から非常口へ」 is showing, the arrow points at the culture
       tank and the boss does NOT appear at the emergency door.
       Reaching the door early only warns and keeps the mission.
       The one exception is a party that cannot fuse at all (e.g.
       the partner alone): demanding that fusion would soft-lock
       the run, so the mission is closed out instead — but never
       silently. A short line says why, the objective switches to
       the door, and only after the line has had a moment to read
       does the boss appear, so display and progression never
       disagree. */
    if(stage===3&&sub.ev==="altar1"){
      var doorDist=Math.hypot(player.x-20.6,player.z);
      if(doorDist>4.5)altarGateWarned=false;
      else if(doorDist<=2.6){
        if(fusionPossible()){
          if(!altarGateWarned){
            altarGateWarned=true;
            SFX.clunk();shakeT=fxReduced()?0:0.12;
            toast("扉の先に、大きな気配……先に培養液で合体しよう。",3.2);
            pokeObjective(5);
          }
        }else if(!altarGateSkipPending){
          altarGateSkipPending=true;
          toast("合体できる仲間がいないため、先へ進もう。",3.2);
          subIdx++;stageTime=0;applySubObjective();autosave();
          setTimeout(function(){
            altarGateSkipPending=false;
            if(state==="playing"&&stage===3&&!fusionDone)
              triggerBossIntro("director");
          },1600);
        }
      }
    }
    return;
  }
  var tg=STAGES[stage].target;
  if(stage===5&&player.x>=28.6){
    setStage(6,false);activateStageEnemies(6);
    SFX.creak();pokeObjective(5);
    toast("手術エリア。冷たい白と青緑の光。",3.2);
    setTimeout(function(){partnerSay(
      ["ここ、さむいね。","無影灯、まぶしい……","置いていかないでね。"])},3600);
    return;
  }
  if(stage===6&&player.x>=45&&Math.abs(player.z)<3.5){triggerBossIntro("surgeon");return}
  if(stage===8&&player.x>=52.6){
    setStage(9,false);activateStageEnemies(9);
    SFX.creak();pokeObjective(5);
    toast("院長室まわり。重い木と、赤い絨毯。",3.2);
    return;
  }
  if(stage===9&&player.x>=61.5){triggerBossIntro("socho");return}
  if(stage===12&&player.x>=40&&player.z>=49){triggerBossIntro("nokanshi");return}
  if(stage>=4)return;
  if(Math.hypot(player.x-tg.x,player.z-tg.z)>2.6)return;
  if(stage===0){
    SFX.creak();
    toast("培養液の部屋。待機中の子とは入れ替え、培養液では合体ができる。",3.5);
    setStage(1,false);activateStageEnemies(1);
    setTimeout(function(){if(state==="playing")SFX.moan()},900);
  }else if(stage===1){
    powerOn=true;flickerT=2.4;SFX.clunk();
    panelLampMat.emissive.setHex(0x22aa44);
    setTimeout(function(){paBroadcast()},700);
    setTimeout(function(){SFX.sting();SFX.moan()},2100);
    toast(partnerState()==="nare"?
      "電気が戻った。足元で、なれのはてがうめいている……院内放送が途切れ、白衣のナースが目覚めた。":
     partnerState()==="restored"?
      "電気が戻った。アオスライムは少し離れて震えている……院内放送が途切れ、白衣のナースが目覚めた。":
      "電気が戻った。スライムが震えている……院内放送が途切れ、白衣のナースが目覚めた。",4.5);
    setStage(2,false);activateStageEnemies(2);
  }else if(stage===2){
    SFX.beep();setTimeout(function(){paBroadcast()},500);
    toast(partnerState()==="nare"?
      "非常口のロックが解除された。なれのはてが、出口の方へ体を引きずっている。廊下の奥へ！":
     partnerState()==="restored"?
      "非常口のロックが解除された。アオスライムは、少し離れて出口の方を向いている。廊下の奥へ！":
      "非常口のロックが解除された。スライムが出口の方を向いている。廊下の奥へ！",4);
    setStage(3,false);activateStageEnemies(3);
  }else if(stage===3){
    /* while the no-fusion-partner line is showing, the pending
       timer owns the boss appearance — do not jump ahead of it */
    if(!altarGateSkipPending)triggerBossIntro("director");
  }
}
function gameOver(){
  if(state!=="playing")return;
  state="caught";SFX.caught();clearRecruitQueue();
  $("overText").textContent=boss.active?
    tf("{name}の冷たい手が、肩に触れた。",{name:dispName(boss.name)}):
    t("冷たい手が、肩に触れた。");
  if(document.exitPointerLock)document.exitPointerLock();
  $("danger").style.opacity=1;
  setTimeout(function(){
    $("danger").style.opacity=0;
    $("overScreen").classList.remove("hidden");
    $("touchUI").classList.add("hidden");
  },reduced?300:900);
}
/* post-clear: near the exit, 「病院から出る」 walks the player out into
   the morning light — whiteout, a short branch tableau, then title */
function canLeaveHospital(){
  /* 「病院から出る」only after 夜の総長 (表クリア: gameCleared), and
     only at an actual exit: the final door past the director's office
     (x≈76), or — after 夜の納棺師 — the underground door (z≈64) for
     the true end. Beating 夜の院長 / 夜の執刀医 alone never enables
     it, and the corridor back to the ward (x 19–28) is not an exit. */
  if(typeof gameCleared==="undefined"||!gameCleared)return false;
  if(player.z>30) /* 地下霊安室エリア: true-end exit only */
    return !!hiddenClear&&player.x>=41&&player.x<=47&&player.z>=60.5;
  return player.x>=73&&Math.abs(player.z)<=3.2;
}
var leaveT=0,leavePhase="",leaveStepAcc=0,leaveTrueEnd=false,leaveUnderground=false;
var leaveAirShown=false,leaveLookShown=false;
function startLeaveHospital(){
  if(state!=="playing"||!canLeaveHospital())return;
  initAudio();
  /* True end is ONLY: underground exit with the untouched partner
     slime. Restored slime underground = bad2 (dawn, but distant);
     nare underground = bad1. Neither unlocks the true-clear title
     bonus or the nokanshi accompaniment. */
  leaveUnderground=!!(hiddenClear&&player.z>30);
  leaveTrueEnd=leaveUnderground&&partnerState()==="slime";
  state="leaving";leaveT=0;leavePhase="walk";leaveStepAcc=0;
  leaveAirShown=false;leaveLookShown=false;
  recallAll();clearRecruitQueue();
  $("btnLeaveHospital").classList.add("hidden");
  $("hud").classList.add("hidden");
  $("touchUI").classList.add("hidden");
  if(document.exitPointerLock)document.exitPointerLock();
  SFX.door();setTimeout(function(){SFX.dawn()},700);
  duckBGM(3.2,2.4);
  leaveSub(t("扉が、開く。"),1600);
}
function leaveSub(text,ms){
  var el=$("leaveSub");if(!el)return;
  el.textContent=text;el.classList.add("show");
  clearTimeout(leaveSubTimer);
  leaveSubTimer=setTimeout(function(){el.classList.remove("show")},ms||1800);
}
var leaveSubTimer=null;
function endingStatsText(){
  var ownedN=Object.keys(DEX).filter(function(n){return everOwned(n)}).length;
  var docsN=Object.keys(docsRead).filter(function(k){return docsRead[k]}).length;
  var m=Math.floor(playTime/60),sec=Math.floor(playTime%60);
  return (strongestMode?t("★最強スライム クリア　"):
    slimeMode?t("スライムと一緒モード クリア　"):
    hardMode?t("通常ハード クリア　"):"")+
    tf("👥 {party}　📖 {owned}/{dex}　🧬 {fuse}　📄 {docs}/{docTotal}　⏱ {m}:{s}",
    {party:party.length,owned:ownedN,dex:Object.keys(DEX).length,
     fuse:fusionCount,docs:docsN,docTotal:DOCS.length,
     m:m,s:(sec<10?"0":"")+sec});
}
function showLeaveTableau(){
  var statsEl=$("leaveStats");
  if(statsEl)statsEl.textContent=endingStatsText();
  var hintEl=$("leaveHint");
  if(hintEl){
    var showHint=!leaveTrueEnd&&!endingsSeen.trueEnd;
    hintEl.classList.toggle("hidden",!showHint);
    hintEl.textContent=showHint?
      t("＊手術エリアの非常階段を、総長を倒した後に行ってみよう。"):"";
  }
  var kind=partnerState()==="nare"?"bad1":
    partnerState()==="restored"?"bad2":"good";
  $("leaveScene").className="endScene end-"+kind+(leaveTrueEnd?" end-true":"");
  var trueHead=leaveTrueEnd?t("― トゥルーエンド ―\n"):"";
  if(kind==="bad1"){
    $("leaveCaption").textContent=t("なれのはて「……う、うぅ……」");
    $("leaveBubble").textContent="";$("leaveBubble").style.display="none";
    $("leaveLine").textContent=
      (leaveUnderground?
        t("地下の扉を出たら、夜明けだった。けれど、窓から見送る影はなかった。\n足元で、なれのはてがうめいている。「……う、うぅ……」\n（約束は、果たせなかった。）"):
        t("足元で、なれのはてがうめいている。\nきっと感謝しているに違いない。そう思うことにした。"));
    SFX.moan();
  }else if(kind==="bad2"){
    $("leaveCaption").textContent=t("少し離れて、歩いている。");
    $("leaveBubble").textContent="……";$("leaveBubble").style.display="";
    $("leaveLine").textContent=
      (leaveUnderground?
        t("地下の扉を出たら、夜明けだった。けれど、窓から見送る影はなかった。\nアオスライムは少し離れたまま、窓の方もこちらも見ない。\n（形は戻した。でも、あの時ぼくを材料にしたことは、消えない。心のしこりは、朝の光でも溶けなかった。）\nその距離のまま、ふたりは歩いていく。"):
        t("形は戻っても、関係は戻らなかった。\n（あの時ぼくを材料にしたことは、消えない。心のしこりは残ったままだった。）\n少し離れた距離のまま、ふたりは朝の光の中を歩いていく。"));
  }else{
    $("leaveCaption").textContent=(leaveTrueEnd?t("トゥルーエンド　"):"")+t("ふたりで、朝の光の中へ。");
    $("leaveBubble").textContent=t("約束、守れたね！");
    $("leaveBubble").style.display="";
    $("leaveLine").textContent=trueHead+
      (leaveTrueEnd?
        t("地下の扉を出たら、夜明けだった。病院の窓から、怨霊たちが静かに見送っている。\n肩の上で、アオスライムが跳ねた。「約束、守れたね！」\nふたりで、朝の光の中へ歩いていく。"):
        t("「一緒に脱出できたね！約束、守れたね！」\n……帰ろう、相棒。"));
  }
  $("leaveScreen").classList.remove("hidden");
  requestAnimationFrame(function(){$("leaveScreen").classList.add("show")});
}
var trueEndCleared=false;
function finishLeaveToTitle(){
  leavePhase="";state="title";
  var kind=partnerState()==="nare"?"bad1":
    partnerState()==="restored"?"bad2":"good";
  var rec=clearRecords[currentModeKey()];
  rec.surface=true;endingsSeen.surface=true;
  if(leaveTrueEnd){rec.trueEnd=true;endingsSeen.trueEnd=true}
  else if(kind==="bad1"){rec.bad1=true;endingsSeen.bad1=true}
  else if(kind==="bad2"){rec.bad2=true;endingsSeen.bad2=true}
  else{rec.escape=true;endingsSeen.escape=true}
  if(slimeMode)slimeNormalCleared=true;
  if(strongestMode)strongestCleared=true;
  if(leaveTrueEnd){
    trueEndCleared=true;
    applyTrueClearedTitle();
  }
  if(runActive)writeSave(false);
  runActive=false;
  $("leaveScreen").classList.remove("show");
  $("leaveScreen").classList.add("hidden");
  $("whiteout").style.opacity=0;
  resetWorldForStage(0);setStage(0,false);
  placeAtCheckpoint();
  $("hud").classList.add("hidden");
  $("touchUI").classList.add("hidden");
  $("titleScreen").classList.remove("hidden");
  refreshTitleSaveUI();refreshModeUI();
}
function updateLeave(dt){
  leaveT+=dt;
  if(leavePhase==="walk"){
    var walkSec=fxReduced()?1.4:2.9;
    var targetYaw=leaveUnderground?Math.PI:-Math.PI/2;
    var dy=targetYaw-player.yaw;
    while(dy>Math.PI)dy-=Math.PI*2;while(dy<-Math.PI)dy+=Math.PI*2;
    player.yaw+=dy*Math.min(1,dt*2.4);
    player.pitch+=(0-player.pitch)*Math.min(1,dt*2.4);
    if(leaveUnderground){
      player.z+=dt*1.55;
      player.x+=(44-player.x)*Math.min(1,dt*1.6);
    }else{
      player.x+=dt*1.55;
      player.z+=(0-player.z)*Math.min(1,dt*1.6);
    }
    player.bobPhase+=dt*7.5;
    leaveStepAcc+=dt*1.55;
    if(leaveStepAcc>2.1){leaveStepAcc=0;SFX.step(false)}
    var bob=fxReduced()?0:Math.sin(player.bobPhase)*0.035;
    camera.position.set(player.x,1.62+bob,player.z);
    camera.rotation.set(player.pitch,player.yaw,0);
    dawnLight.intensity=30+leaveT*26;
    dawnLight2.intensity=30+leaveT*26;
    if(leaveT>walkSec*0.45&&!leaveAirShown){
      leaveAirShown=true;
      leaveSub(t("外の空気だ。雨上がりの匂いがする。"),1900);
    }
    $("whiteout").style.opacity=
      clamp((leaveT-walkSec*0.72)/(walkSec*0.28),0,1).toFixed(3)*0.55;
    if(leaveT>=walkSec){
      leavePhase="look";leaveT=0;
      var kind2=partnerState()==="nare"?"bad1":
        partnerState()==="restored"?"bad2":"good";
      leaveSub(kind2==="bad1"?t("……う、うぅ……"):
        kind2==="bad2"?"……":t("「約束、守れたね！」"),2200);
      if(kind2==="bad1")SFX.moan();
    }
  }else if(leavePhase==="look"){
    /* turn back once: dark windows, no more footsteps */
    var lookSec=fxReduced()?1.2:2.4;
    var backYaw=leaveUnderground?0:Math.PI/2;
    var dy2=backYaw-player.yaw;
    while(dy2>Math.PI)dy2-=Math.PI*2;while(dy2<-Math.PI)dy2+=Math.PI*2;
    player.yaw+=dy2*Math.min(1,dt*1.5);
    player.pitch+=(0.06-player.pitch)*Math.min(1,dt*1.5);
    camera.position.set(player.x,1.62,player.z);
    camera.rotation.set(player.pitch,player.yaw,0);
    if(leaveT>lookSec*0.55&&!leaveLookShown){
      leaveLookShown=true;
      leaveSub(leaveTrueEnd?
        t("病院の窓から、怨霊たちが静かに見送っている。"):
        leaveUnderground?
        t("振り返ると、病院の窓は暗かった。見送る影は、なかった。"):
        t("振り返ると、病院の窓は暗かった。もう、足音はしない。"),2100);
    }
    $("whiteout").style.opacity=
      (0.55+0.45*clamp((leaveT-lookSec*0.6)/(lookSec*0.4),0,1)).toFixed(3);
    if(leaveT>=lookSec){
      leavePhase="scene";leaveT=0;
      $("whiteout").style.opacity=1;
      showLeaveTableau();
    }
  }
  /* scene phase waits: reading the ending and results is manual.
     Only the 「タイトルへ」 button returns to the title. */
}
$("btnLeaveHospital").addEventListener("click",startLeaveHospital);
$("btnLeaveTitle").addEventListener("click",function(){
  if(state==="leaving"&&leavePhase==="scene")finishLeaveToTitle();
});
/* ---- recruit offer: the banished enemy quietly reappears, harmless.
   Default: a popup asks 「仲間にしますか？」 and the game pauses.
   With 設定「仲間化を自動にする」on, it joins automatically (toast only).
   Owned species never offer; overflow beyond 3 in hand waits in the
   culture room. Offers queue one at a time. */
function clearRecruitQueue(){
  recruitQueue=[];activeRecruit=null;recruitTimer=0;
  $("recruitScreen").classList.add("hidden");
}
function enqueueRecruit(e){
  if(slimeMode){e.pendingChoice=false;e.appearing=false;e.fading=-1;e.fade=1;return}
  if(ownsSpecies(e.key)){ /* became owned meanwhile: slip away quietly */
    e.pendingChoice=false;e.appearing=false;e.fading=-1;e.fade=1;return;
  }
  if(activeRecruit!==e&&recruitQueue.indexOf(e)<0)recruitQueue.push(e);
  showNextRecruit();
}
function showNextRecruit(){
  if(activeRecruit||!recruitQueue.length)return;
  var e=recruitQueue.shift();
  if(!e.appearing||!e.pendingChoice){showNextRecruit();return}
  activeRecruit=e;
  if(SETTINGS.autoRecruit){acceptRecruit(true);return}
  renderRecruit();
  state="recruit";
  if(document.exitPointerLock)document.exitPointerLock();
  $("recruitScreen").classList.remove("hidden");
  SFX.moan();
}
function renderRecruit(){
  var e=activeRecruit;if(!e)return;
  var sp=SPECIES[e.key],rar=sp.rarity,hand=handMons();
  $("recruitTitle").textContent=
    tf("{name}が仲間になりたそうにしている",{name:dispName(uniqueAllyName(sp.name))});
  /* short only; full ability text lives in the dex / long-press detail */
  $("recruitSub").innerHTML=
    '<div class="abLine">'+(rar?'<span class="abName">'+rar.mark+" "+esc(t(rar.label))+
      "（"+Math.round(rar.chance*100)+"%）</span>　":"")+
    esc(spAbilities(sp).map(abShort).join("　"))+
    esc(tf("　安全地帯 半径{r}m",
      {r:rangeForName(sp.name,spAbilities(sp)).toFixed(1)}))+"</div>"+
    '<div class="rangeLine">'+esc(hand.length>=handCapacity()?
      t("手持ちいっぱい → 培養液の部屋で待機"):
      tf("手持ち {a}/{b} → ドックへ",{a:hand.length,b:MAX_HAND}))+"</div>";
  drawPreview($("recruitCanvas"),sp.traits);
}
function finishRecruitOffer(){
  activeRecruit=null;recruitTimer=0;
  $("recruitScreen").classList.add("hidden");
  if(state==="recruit")state="playing";
  showNextRecruit();
}
var recruitRunToken=0;
function acceptRecruit(auto){
  var e=activeRecruit;if(!e)return;
  initAudio();
  var sp=SPECIES[e.key];
  var allyName=uniqueAllyName(sp.name);
  var toStandby=handMons().length>=handCapacity();
  var ex=e.x,ez=e.z,token=recruitRunToken;
  /* instant reaction first: popup closes, sound + ring + toast,
     the game is playable again on this very frame */
  e.pendingChoice=false;e.appearing=false;e.active=false;
  e.mesh.visible=false;e.label.visible=false;
  e.respawnT=rand(20,32);
  spawnRingEffect(ex,ez,0x8fe3ae,2);
  SFX.pickup();
  finishRecruitOffer();
  pokeDock();
  toast(auto?
    tf("{name} が自動で仲間になった！{note}",{name:dispName(allyName),
      note:toStandby?t("（培養液の部屋で待機）"):""}):
    toStandby?
    tf("{name} が仲間になった！ 手持ち満杯なので、培養液の部屋で待機するよ。",
      {name:dispName(allyName)}):
    tf("{name} が仲間になった！ ドックをタップで配置できる。能力「{ability}」。",
      {name:dispName(allyName),ability:spAbilities(sp).map(abName).join("・")}),
    auto?2.4:3.6);
  setTimeout(function(){partnerSay(
    ["新しい仲間だね！","よろしく、だね。","にぎやかになってきたね。"])},3800);
  /* mesh build + standby layout on the next frame, dock redraw the
     frame after, autosave on idle time — never one heavy frame */
  requestAnimationFrame(function(){
    if(token!==recruitRunToken)return; /* run was restarted */
    if(ownsSpecies(e.key))return;
    spawnBurst(ex,1.1,ez,0x8fe3ae,28,2.2);
    var ally=createAlly(allyName,sp.name,
      JSON.parse(JSON.stringify(sp.traits)),spAbilities(sp),null,
      sp.rarity?sp.rarity.mark+" "+sp.rarity.label:"",
      toStandby?"standby":"hand",[sp.name],0);
    if(!toStandby)selectedId=ally.id;
    requestAnimationFrame(function(){
      if(token!==recruitRunToken)return;
      refreshSelectedUI();pokeDock();
      autosave();
    });
  });
}
function declineRecruit(timedOut){
  var e=activeRecruit;if(!e)return;
  e.pendingChoice=false;e.appearing=false;
  e.fading=-1;e.fade=1; /* fades away, respawns later elsewhere */
  finishRecruitOffer();
  if(!timedOut)toast(tf("{name} を見逃した。",{name:dispName(e.name)}),1.6);
}
function updateRecruit(dt){/* popup waits for the player; no timer */}
$("btnRecruit").addEventListener("pointerdown",function(e){
  e.preventDefault();e.stopPropagation();
  if(state==="recruit")acceptRecruit(false);
});
$("btnSpare").addEventListener("pointerdown",function(e){
  e.preventDefault();e.stopPropagation();
  if(state==="recruit")declineRecruit(false);
});

/* ================= ENEMY AI ================= */
function enemyCanSee(e){
  if(!e.active||e.fading<0||player.hiding||playerSafe()||e.appearing)return false;
  var dx=player.x-e.x,dz=player.z-e.z,dist=Math.hypot(dx,dz);
  var act=deployedAbilities();
  var range=(player.crouch?6.5:(player.flashOn?13:9))*
    SCARE[scareLevel].sight*e.def.sightMul*(act.calm?0.78:1);
  if(dist>range)return false;
  if(dist>2.2){
    var fx=Math.sin(e.yaw),fz=Math.cos(e.yaw);
    if((dx*fx+dz*fz)/(dist||1)<0.22)return false;
  }
  return losClear(e.x,e.z,player.x,player.z);
}
function updateEnemy(e,dt,t){
  /* respawn after banish */
  if(!e.active){
    if(e.def.stage>stage)return;
    if(e.respawnT>0){
      e.respawnT-=dt;
      if(e.respawnT<=0&&state==="playing"){
        activateEnemy(e);
        var d=Math.hypot(player.x-e.x,player.z-e.z);
        if(d<17)SFX.moan();
      }
    }
    return;
  }
  /* fade in / out */
  if(e.fading!==0){
    e.fade+=e.fading*dt*1.15;
    if(e.fading<0&&e.fade<=0){
      e.fade=0;e.fading=0;
      if(e.pendingChoice){
        /* vanished... then quietly fades back in, a little apart, watching */
        e.appearing=true;e.active=true;e.mode="wander";e.path=[];
        var pa=Math.atan2(e.x-player.x,e.z-player.z);
        var nx=player.x+Math.sin(pa)*2.6,nz=player.z+Math.cos(pa)*2.6;
        var pp={x:nx,z:nz};collideCircle(pp,0.45,wallBlockers);
        e.x=clamp(pp.x,-21.4,81.4);e.z=clamp(pp.z,-13.4,13.4);
        e.yaw=Math.atan2(player.x-e.x,player.z-e.z);
        e.fading=1;e.mesh.visible=true;e.label.visible=true;
        setEnemyOpacity(e,0);
        toast(tf("……消えたはずの {name} が、すっと現れてこちらを見ている。",{name:dispName(e.name)}),2.2);
        SFX.moan();
      }else{
        e.active=false;
        e.mesh.visible=false;e.label.visible=false;
        e.respawnT=rand(9,15);
      }
      return;
    }
    if(e.fading>0&&e.fade>=1){
      e.fade=1;e.fading=0;setEnemyOpacity(e,1);
      if(e.appearing&&e.pendingChoice&&state==="playing")enqueueRecruit(e);
    }
    setEnemyOpacity(e,clamp(e.fade,0,1));
    e.mesh.position.set(e.x,0.1+(1-e.fade)*0.25,e.z);
    e.mesh.rotation.y=e.yaw;
    e.label.position.set(e.x,e.key==='nurse'?2.45:2.05,e.z);
    if(e.fading<0||e.appearing)return;
  }
  if(e.appearing){
    /* harmless: stands still, watching the player, waiting for an answer */
    e.yaw=Math.atan2(player.x-e.x,player.z-e.z);
    var abob=Math.abs(Math.sin(t*2.6+e.phase))*0.05;
    e.mesh.position.set(e.x,abob,e.z);
    e.mesh.rotation.y=e.yaw-(SPECIES[e.key].traits.body==="dog"?Math.PI/2:0);
    e.label.position.set(e.x,(e.key==="nurse"?2.45:2.05)+abob,e.z);
    return;
  }
  var distP=Math.hypot(player.x-e.x,player.z-e.z);
  e._seeT=(e._seeT||0)-dt;
  if(e._seeT<=0){e._seeT=0.12+Math.random()*0.05;e._see=enemyCanSee(e)}
  var see=e._see;
  if(see){
    if(e.mode!=="chase"&&!scareDone.firstChase){
      scareDone.firstChase=true;SFX.sting();
      toast("見つかった！ 配置して迎撃させるか、逃げて！",2.8);
    }
    e.mode="chase";e.loseTimer=0;e.seenAt=t;
  }else if(e.mode==="chase"){
    e.loseTimer+=dt;
    if(e.loseTimer>4.5||playerSafe()){e.mode="wander";e.wp=null;e.path=[]}
  }
  if(e.mode!=="chase"&&player._dashing&&distP<8&&!playerSafe()&&
     losClear(e.x,e.z,player.x,player.z)){
    e.mode="chase";e.loseTimer=0;
  }
  var speed=(e.mode==="chase"?(stage>=12?4.45:stage>=5?4.1:3.8):1.4)*
    SCARE[scareLevel].foeSpeed*e.def.speedMul*
    mudSlowFactor(e.x,e.z,false);
  /* strongest slime aura: spirits flinch before entering the circle */
  if(strongestMode){
    var smStrong=party.filter(function(m){return strongestPartner(m)&&m.deployed})[0];
    if(smStrong){
      var sdHome=Math.hypot(e.x-smStrong.homeX,e.z-smStrong.homeZ);
      if(sdHome<monRange(smStrong)+2.6&&sdHome>monRange(smStrong)*0.55){
        speed*=0.5;
        if(Math.random()<dt*2.2)
          spawnBurst(e.x,1.0,e.z,0x7fdcff,5,0.7);
      }
    }
  }
  e.repath-=dt;
  if(e.mode==="chase"){
    if(e.repath<=0){e.path=findPath(e.x,e.z,player.x,player.z);e.repath=0.45}
  }else if(!e.wp||Math.hypot(e.x-e.wp.x,e.z-e.wp.z)<0.9){
    var wpts=WANDER_FLOORS[e.def.floor||1];
    var p=wpts[(Math.random()*wpts.length)|0];
    if(Math.hypot(p[0]-ALTAR.x,p[1]-ALTAR.z)>SAFE_R){
      e.wp={x:p[0],z:p[1]};e.path=findPath(e.x,e.z,e.wp.x,e.wp.z);
    }
  }
  if(e.path.length){
    var wp=e.path[0];
    var dx=wp.x-e.x,dz=wp.z-e.z,d=Math.hypot(dx,dz);
    if(d<0.45)e.path.shift();
    else{
      var targetYaw=Math.atan2(dx,dz);
      var dy=targetYaw-e.yaw;
      while(dy>Math.PI)dy-=Math.PI*2;while(dy<-Math.PI)dy+=Math.PI*2;
      e.yaw+=clamp(dy,-2.6*dt,2.6*dt);
      e.x+=Math.sin(e.yaw)*speed*dt;
      e.z+=Math.cos(e.yaw)*speed*dt;
      var fp={x:e.x,z:e.z};collideCircle(fp,0.36,wallBlockers);
      var adx=fp.x-ALTAR.x,adz=fp.z-ALTAR.z,ad=Math.hypot(adx,adz);
      if(ad<SAFE_R+0.35&&ad>0.01){
        fp.x=ALTAR.x+adx/ad*(SAFE_R+0.35);
        fp.z=ALTAR.z+adz/ad*(SAFE_R+0.35);
      }
      e.x=fp.x;e.z=fp.z;
    }
  }
  /* gentle separation so enemies don't stack */
  enemies.forEach(function(o){
    if(o===e||!o.active)return;
    var dx=e.x-o.x,dz=e.z-o.z,d=Math.hypot(dx,dz);
    if(d>0.01&&d<0.9){e.x+=dx/d*(0.9-d)*0.5*dt*3;e.z+=dz/d*(0.9-d)*0.5*dt*3}
  });
  var bobY=Math.abs(Math.sin(t*(e.mode==="chase"?7:4)+e.phase))*0.05;
  e.mesh.position.set(e.x,bobY,e.z);
  var faceYaw=e.yaw-(SPECIES[e.key].traits.body==="dog"?Math.PI/2:0);
  e.mesh.rotation.y=faceYaw;
  e.mesh.rotation.z=fxReduced()?0:Math.sin(t*1.7+e.phase)*0.03;
  e.label.position.set(e.x,(e.key==='nurse'?2.45:2.05)+bobY,e.z);
  e.whisperT-=dt;
  if(e.whisperT<=0){
    e.whisperT=rand(8,16);
    if(distP<15&&distP>4)SFX.moan();
  }
  /* catch — never inside a safe zone (altar or a deployed monster's circle) */
  if(distP<1.02&&!player.hiding&&!playerSafe()&&catchGraceT<=0&&!e.appearing)gameOver();
  if(player.hiding&&distP<1.6&&e.mode==="chase"&&t-e.seenAt<1.2&&!playerSafe()&&catchGraceT<=0)gameOver();
}

/* ================= DEPLOYED MONSTERS: wander + intercept ================= */
var cooldownUiT=0;
function updateDeployed(dt,nowT){
  var anyCooldown=false;
  party.forEach(function(m){
    if(m.cooldown>0){m.cooldown-=dt;anyCooldown=true}
    if(m.stunT>0)m.stunT-=dt;
    if(!m.deployed){
      /* a cracked circle mends slowly in hand during a boss fight;
         recalling and redeploying the same monster is no reset */
      if(boss.active&&m.crack>0)m.crack=Math.max(0,m.crack-dt/6);
      return;
    }
    if(m.leftParty){
      m.mesh.visible=true;m.label.visible=true;
      m.ring.visible=true;m.disc.visible=true;
      m.mesh.position.set(m.homeX,0.12+Math.abs(Math.sin(nowT*2.2+m.phase))*0.04,m.homeZ);
      m.mesh.rotation.y=m.leftRotY||0; /* facing the exit, away from you */
      m.label.position.set(m.homeX,1.25,m.homeZ);
      m.ring.material.opacity=0.3+Math.sin(nowT*2.4+m.phase)*0.08;
      m.ring.material.color.setHex(0xffd9a0);
      m.disc.material.opacity=0.05;
      return;
    }
    /* resting: too far from the player — everything switches off */
    var distHome=Math.hypot(player.x-m.homeX,player.z-m.homeZ);
    if(!m.resting&&m.attackT<=0&&!(m.stunT>0)&&distHome>restDistance(m)){
      m.resting=true;
      m.label.userData.setText(m.name,"💤 休憩中…","#b9c8d8");
      toast(tf("{name} は休憩中になった。近づくと配置中に戻る。",{name:monDispName(m)}),2.6);
      refreshSelectedUI();
    }else if(m.resting&&distHome<=restDistance(m)-1.5){
      m.resting=false;m.mesh.scale.setScalar(m.baseScale||1);m.mesh.rotation.z=0;
      setAllyLabel(m);
      toast(tf("{name} が目を覚ました。配置中に戻ったよ。",{name:monDispName(m)}),2.2);
      refreshSelectedUI();
    }
    if(m.resting){
      /* sleepy: drift back home, squash + tilt, grey ring (not safe),
         no wander, no intercept, no light/ability */
      m.x+=(m.homeX-m.x)*Math.min(1,dt*1.5);
      m.z+=(m.homeZ-m.z)*Math.min(1,dt*1.5);
      var breathe=1+Math.sin(nowT*1.6+m.phase)*0.03;
      var bs=m.baseScale||1;
      m.mesh.scale.set(bs*breathe,bs*0.82*breathe,bs*breathe);
      m.mesh.rotation.z=Math.sin(nowT*0.9+m.phase)*0.07;
      m.mesh.position.set(m.x,0.05,m.z);
      m.label.position.set(m.x,(m.traits.body==="nurse"?1.9:1.05),m.z);
      m.ring.visible=true;m.disc.visible=true;
      m.ring.material.color.setHex(0x8a97a3);
      m.ring.material.opacity=0.16+Math.sin(nowT*1.6+m.phase)*0.04;
      m.disc.material.opacity=0.02;
      m.light.intensity=0;
      return;
    }
    if(m.stunT>0){
      /* roar/charge stun: no intercept, no safe zone, and NO ring at all —
         a visible green circle always means you cannot be caught */
      m.mesh.position.set(m.x+rand(-0.02,0.02),0.12,m.z+rand(-0.02,0.02));
      m.label.position.set(m.x,m.traits.body==="nurse"?2.15:1.25,m.z);
      m.ring.visible=false;m.disc.visible=false;m.light.intensity=0;
      if(!m._stunShown){m._stunShown=true;
        m.label.userData.setText(monDispName(m),t("怯んでいる…"),"#ffd9a0")}
      return;
    }
    if(m._stunShown){
      m._stunShown=false;setAllyLabel(m);
      toast(tf("{name} が立ち直った。緑の円が戻ったよ。",{name:monDispName(m)}),2);
    }
    m.ring.visible=true;m.disc.visible=true;
    var range=effRange(m);
    /* crack pressure: enemy inside + player staying = shrink;
       player leaves = recover; enemy outside = hold */
    if(state==="playing"){
      var pIn=Math.hypot(player.x-m.homeX,player.z-m.homeZ)<=safeRange(m);
      var bossIn=boss.active&&boss.mode!=="retreated"&&
        boss.mode!=="intro"&&boss.mode!=="phaseBreak"&&
        Math.hypot(boss.x-m.homeX,boss.z-m.homeZ)<=range;
      var enemyIn=bossIn;
      if(!enemyIn)for(var ei=0;ei<enemies.length;ei++){var ee=enemies[ei];
        if(ee.active&&ee.fading>=0&&!ee.appearing&&!ee.pendingChoice&&
           Math.hypot(ee.x-m.homeX,ee.z-m.homeZ)<=range){enemyIn=true;break}}
      if(enemyIn&&pIn){
        /* party mode: a boss inside the circle cracks it in ~8.5s
           (a chimera's holds longer — fusion pays off), so camping
           one circle breaks it; rotating circles or stepping out
           lets it mend. Solo keeps the gentler ~26s baseline.
           Still only while an enemy is inside the circle. */
        m.crack=Math.min(1,(m.crack||0)+
          dt*crackRate(m)/(bossIn?(slimeMode?13:hardMode?6:8.5):30));
        var warnAt=m.crack>=0.72?2:m.crack>=0.38?1:0;
        if(warnAt>(m._crackWarn||0)){
          m._crackWarn=warnAt;
          noiseHit(0.25,300,0.12,"lowpass");tone(140,0.3,"sawtooth",0.03,70);
          toast(warnAt>=2?t("安全地帯が、もうすぐ破れる……！ 離れるか、置き直して。"):
            t("安全地帯に、ひびが入っていく……。"),2.4);
        }
        if(m.crack>=1&&bossIn){
          m.crack=0.35;m._crackWarn=0;
          noiseHit(0.5,240,0.22,"lowpass");tone(90,0.6,"sawtooth",0.06,45);
          spawnBurst(m.homeX,0.5,m.homeZ,0xffb84d,44,2.4);
          spawnRingEffect(m.homeX,m.homeZ,0xff8a5c,range);
          toast(t("安全地帯が破れた！ 離れて、置き直そう。"),2.8);
          if(slimeMode){stunDeployed(m,2.2);grantCatchGrace(2.6)}
          else recallDeployed(m,curseActive()?curseLockSec():3.4);
          refreshSelectedUI();return;
        }
        if(m.crack>0.55&&Math.random()<dt*2)
          spawnBurst(m.homeX+rand(-range,range)*0.7,0.25,
            m.homeZ+rand(-range,range)*0.7,0xffd9a0,6,0.9);
      }else if(!pIn){
        m.crack=Math.max(0,(m.crack||0)-dt/(slimeMode?5:2.5));
        if(m.crack<0.3)m._crackWarn=0;
      }
    }
    /* displayed circle == safe judgement in every mode, including
       the nokanshi shrink (solo 0.82 / strongest 0.9 / party 0.7) */
    var shrinkF=safeRange(m)/monRange(m);
    m.ring.scale.set(shrinkF,shrinkF,shrinkF);
    m.disc.scale.set(shrinkF,shrinkF,shrinkF);
    if(m.triple){updateTripleSlash(m,dt);return}
    /* intercept check: enemy inside the ring around home */
    m._scanT=(m._scanT===undefined?Math.random()*0.08:m._scanT)-dt;
    if(m.attackT<=0&&m.cooldown<=0&&state==="playing"&&m._scanT<=0){
      m._scanT=0.08;
      var target=null,bd=interceptRange(m);
      enemies.forEach(function(e){
        if(!e.active||e.fading<0||e.appearing||e.pendingChoice)return;
        var d=Math.hypot(e.x-m.homeX,e.z-m.homeZ);
        if(d<bd&&losClear(m.homeX,m.homeZ,e.x,e.z)){bd=d;target=e}
      });
      if(boss.active&&boss.mode!=="stagger"&&boss.mode!=="intro"&&boss.mode!=="phaseBreak"&&boss.mode!=="retreated"){
        var bd2=Math.hypot(boss.x-m.homeX,boss.z-m.homeZ);
        if(bd2<bd&&losClear(m.homeX,m.homeZ,boss.x,boss.z))target=boss;
      }
      if(target&&m.abilities.indexOf("triple")>=0&&!m.triple){
        m.triple={target:target,t:0,hits:0,
          baseAng:Math.atan2(m.x-target.x,m.z-target.z)};
        spawnBurst(m.x,0.8,m.z,0x2a2f3a,30,2);
        m.x=target.x+Math.sin(m.triple.baseAng)*0.95;
        m.z=target.z+Math.cos(m.triple.baseAng)*0.95;
        var tp={x:m.x,z:m.z};collideCircle(tp,0.35,wallBlockers);
        m.x=tp.x;m.z=tp.z;
        m.mesh.position.set(m.x,0.35,m.z);
        m.mesh.rotation.y=Math.atan2(target.x-m.x,target.z-m.z);
        spawnBurst(m.x,0.9,m.z,0xcfe8ff,26,2.2);
        SFX.teleport();
      }else if(target){
        m.attackT=0.001;
        m.attackFrom={x:m.x,z:m.z};
        m.attackTo={x:target.x,z:target.z};
        m.attackTarget=target;
        SFX.lunge();
      }
    }
    if(m.attackT>0){
      m.attackT+=dt/(strongestPartner(m)?0.24:
        isChimera(m)||m.abilities.indexOf("range")>=0?0.27:0.34);
      var k=Math.min(1,m.attackT);
      var ease=1-Math.pow(1-k,3);
      m.x=m.attackFrom.x+(m.attackTo.x-m.attackFrom.x)*ease;
      m.z=m.attackFrom.z+(m.attackTo.z-m.attackFrom.z)*ease;
      m.mesh.position.set(m.x,0.12+Math.sin(k*Math.PI)*0.55,m.z);
      m.mesh.rotation.y=Math.atan2(m.attackTo.x-m.attackFrom.x,
        m.attackTo.z-m.attackFrom.z)-
        (m.traits.body==="dog"?Math.PI/2:0);
      m.mesh.scale.setScalar((m.baseScale||1)*(1+Math.sin(k*Math.PI)*0.22));
      if(Math.random()<0.4)spawnBurst(m.x,0.7,m.z,
        new THREE.Color(m.traits.color).getHex(),2,0.8);
      if(m.abilities.indexOf("range")>=0&&Math.random()<0.7)
        spawnBurst(m.x,0.95,m.z,0xcfe8ff,3,0.5);
      if(k>=1){
        m.attackT=0;
        m.mesh.scale.setScalar(m.baseScale||1);
        var tgt=m.attackTarget;
        spawnBurst(m.x,0.8,m.z,new THREE.Color(m.traits.color).getHex(),36,2.2);
        spawnRingEffect(m.x,m.z,0xffd9a0,1.8);
        spawnRingEffect(m.x,m.z,0xffffff,1.1);
        noiseHit(0.22,900,0.18,"bandpass");tone(520,0.16,"triangle",0.07,180);
        var landed=true;
        if(tgt&&tgt.isBoss)landed=hitBoss(m);
        else if(tgt&&tgt.active&&tgt.fading>=0)banishEnemy(tgt,m);
        /* swatted by the boss guard: partly refunded cooldown.
           A chimera's boss intercept is slower than its field one,
           so fusion is strong without melting bosses. */
        m.cooldown=!landed?2.0:
          BOSS_POWER[m.species]?BOSS_POWER[m.species].cooldown:
          strongestPartner(m)?
            (m.abilities.indexOf("range")>=0?1.25:1.55):
          soloPartner(m)?3.3:
          (isChimera(m)?(tgt&&tgt.isBoss?(m.depth>=2?3.4:3.8):2.7):3.6)*
            (m.abilities.indexOf("range")>=0?0.82:1);
        m.tx=m.homeX;m.tz=m.homeZ;m.wanderT=0.4;
        refreshSelectedUI();
      }
    }else{
      /* small slow wander around the deploy point */
      m.wanderT-=dt;
      var dx=m.tx-m.x,dz=m.tz-m.z,dist=Math.hypot(dx,dz);
      if(m.wanderT<=0||dist<0.08){
        var a=Math.random()*Math.PI*2,r=rand(0.25,1.15);
        m.tx=m.homeX+Math.cos(a)*r;m.tz=m.homeZ+Math.sin(a)*r;
        var wp={x:m.tx,z:m.tz};collideCircle(wp,0.35,wallBlockers);
        m.tx=wp.x;m.tz=wp.z;
        m.wanderT=rand(2.2,4.5);
      }else if(dist>0.05){
        var sp=Math.min(dist,dt*0.55);
        m.x+=dx/dist*sp;m.z+=dz/dist*sp;
        var targetYaw=Math.atan2(dx,dz)-(m.traits.body==="dog"?Math.PI/2:0);
        var dy=targetYaw-m.mesh.rotation.y;
        while(dy>Math.PI)dy-=Math.PI*2;while(dy<-Math.PI)dy+=Math.PI*2;
        m.mesh.rotation.y+=dy*Math.min(1,dt*5);
      }
      /* tremble + stare when an enemy approaches the ring */
      var near=nearestEnemy(99);
      var tremble=0;
      if(near){
        var nd=Math.hypot(near.x-m.homeX,near.z-m.homeZ);
        if(nd<range+3.5){
          tremble=0.012;
          var lookYaw=Math.atan2(near.x-m.x,near.z-m.z)-
            (m.traits.body==="dog"?Math.PI/2:0);
          var dy2=lookYaw-m.mesh.rotation.y;
          while(dy2>Math.PI)dy2-=Math.PI*2;while(dy2<-Math.PI)dy2+=Math.PI*2;
          m.mesh.rotation.y+=dy2*Math.min(1,dt*8);
        }
      }
      m.mesh.position.set(m.x+(tremble?rand(-tremble,tremble):0),
        0.12+Math.abs(Math.sin(nowT*3+m.phase))*0.07,
        m.z+(tremble?rand(-tremble,tremble):0));
    }
    m.label.position.set(m.x,(m.traits.body==="nurse"?2.15:1.25),m.z);
    /* ring pulse; brighter when enemy inside / ready */
    var ready=m.cooldown<=0;
    var playerInside=Math.hypot(player.x-m.homeX,player.z-m.homeZ)<=safeRange(m);
    m.ring.material.opacity=(ready?0.34+Math.sin(nowT*3.2+m.phase)*0.1:0.2)+
      (playerInside?0.18:0)+(strongestPartner(m)?0.28:0);
    var roarSoon=boss.active&&bossCfg().pressure&&boss.mode==="chase"&&boss.roarT<=2.2;
    var crackK=m.crack||0;
    m.ring.material.color.setHex(roarSoon?
      (Math.sin(nowT*5)>0?0xffb84d:0xc9e8a8):
      crackK>=0.72?0xff7a5c:crackK>=0.38?0xffc46b:
      safeShrinkActive()?0x9fd4f2:
      playerInside?0xc9ffd8:0x8fe3ae);
    m.disc.material.color.setHex(crackK>=0.38?0xffb84d:
      strongestPartner(m)?0x4fc3ff:0x8fe3ae);
    m.disc.material.opacity=(playerInside?0.12:(ready?0.055:0.03))+
      (strongestPartner(m)?0.09:0);
    if(m.glow){
      m.glow.visible=true;
      m.glow.position.set(m.x,1.15+Math.sin(nowT*2.6+m.phase)*0.12,m.z);
      m.glow.material.rotation=nowT*0.7;
    }
    /* light ability / lantern glow */
    m.light.position.set(m.x,1.05,m.z);
    if(strongestPartner(m))
      m.light.intensity=m.abilities.indexOf("light")>=0?11:6.5;
    else if(m.abilities.indexOf("light")>=0)m.light.intensity=9;
    else if(m.traits.lantern)m.light.intensity=4;
    else m.light.intensity=0;
  });
  if(anyCooldown){
    cooldownUiT-=dt;
    if(cooldownUiT<=0){cooldownUiT=1;refreshSelectedUI()}
  }
}

/* ================= PARTY / CHIMERA FUSION UI ================= */
function esc(s){return String(s).replace(/[&<>"']/g,function(c){
  return{"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]})}
function colorCss(hex){return "#"+("000000"+hex.toString(16)).slice(-6)}
var partyOpenVia="altar";
function noteFusionSuccess(a,b,resultName){
  fusionCount++;
  fusionDone=true;
  discoveredCombos[comboKey(a.baseSpecies||a.name,
    b.baseSpecies||b.name,resultName)]=true;
  if(typeof fusedSpecies!=="undefined")fusedSpecies[resultName]=true;
  /* first-area fusion mission: any successful fusion, by any route
     (hand/standby mix, reopening the window, nare fusion), clears it */
  var sub=typeof subActive==="function"?subActive():null;
  if(stage===3&&sub&&sub.ev==="altar1"){
    subIdx++;stageTime=0;applySubObjective();
  }
}
function openParty(via){
  if(slimeMode){
    toast("スライムと一緒モードでは配合できない。ふたりだけで行こう。",3);
    partnerSay(["ふたりだけの約束だね。","ぼくと一緒なら大丈夫。"],true);
    return;
  }
  partnerSay(["培養液、あったかいね。","誰と誰を合わせる？","ここは、ほっとするね。"]);
  clearInputs();
  if(state!=="playing")return;
  partyOpenVia=via||"altar";
  fuseSel={a:null,b:null};fuseAbSel=null;fuseAbKey="";
  swapSel={standby:null,hand:null};
  state="party";
  if(document.exitPointerLock)document.exitPointerLock();
  renderParty();
  $("partyScreen").classList.remove("hidden");
}
function closeParty(){
  hideMonDetail();
  fuseSel={a:null,b:null};fuseAbSel=null;fuseAbKey="";
  swapSel={standby:null,hand:null};
  partyTab=null;
  $("partyScreen").classList.add("hidden");
  if(state==="party")state="playing";
  refreshSelectedUI();
}
$("btnCloseParty").addEventListener("click",closeParty);
function abilityText(m){
  return abilityLinesHtml(m.abilities)+rangeLineHtml(monRange(m));
}
function ownsSpeciesName(name){
  return party.some(function(m){return m.species===name});
}
function ownsBoss(){return ownsSpeciesName("夜の院長")}
/* boss fusion recipes: each boss joins only by fusion, and only after
   its floor is cleared. 夜の総長 = 夜の院長 + 夜の執刀医, and only
   after the socho itself has been defeated. */
var BOSS_RECIPES={
 director:{name:"夜の院長",species:"boss",abilities:BOSS_POWER["夜の院長"].abilities,
   cond:"（白衣のナース×ホウタイの患者）＋（カゲイヌ×ヤミコウモリ）",
   lockText:"病棟エリアの主を倒した後だけ合成できる",
   unlocked:function(){return floor1Clear}},
 surgeon:{name:"夜の執刀医",species:"surgeon",abilities:BOSS_POWER["夜の執刀医"].abilities,
   cond:"（モニターの目×ヌイハリの患者）＋（マスイの影×カゲイヌ）",
   lockText:"手術エリアの主を倒した後だけ合成できる",
   unlocked:function(){return floor2Clear}},
 socho:{name:"夜の総長",species:"socho",abilities:BOSS_POWER["夜の総長"].abilities,
   cond:"夜の院長＋夜の執刀医",
   lockText:"夜の総長を倒した後だけ合成できる",
   unlocked:function(){return gameCleared}}
};
function recipeKind(a,b){
  function has(m,names){
    return names.every(function(n){return m.lineage.indexOf(n)>=0});
  }
  function halves(h1,h2){
    return (has(a,h1)&&has(b,h2))||(has(a,h2)&&has(b,h1));
  }
  if((a.species==="夜の院長"&&b.species==="夜の執刀医")||
     (a.species==="夜の執刀医"&&b.species==="夜の院長"))return "socho";
  if(halves(["白衣のナース","ホウタイの患者"],["カゲイヌ","ヤミコウモリ"]))
    return "director";
  if(halves(["モニターの目","ヌイハリの患者"],["マスイの影","カゲイヌ"]))
    return "surgeon";
  return null;
}
function isBossRecipe(a,b){return !!recipeKind(a,b)}
function fusionPreview(a,b){
  var ta=a.traits,tb=b.traits;
  function blend(c1,c2){
    var r=Math.round((((c1>>16)&255)+((c2>>16)&255))/2),
        g=Math.round((((c1>>8)&255)+((c2>>8)&255))/2),
        bl=Math.round(((c1&255)+(c2&255))/2);
    return (r<<16)|(g<<8)|bl;
  }
  var merged=[];
  a.abilities.concat(b.abilities).forEach(function(ab){
    if(ABILITIES[ab]&&merged.indexOf(ab)<0)merged.push(ab);
  });
  /* 咆哮しのぎ comes from fusing two eared monsters (or boss
     allies): one holder is reachable early (dog x bat), two needs
     another eared pair, three is a dex/fusion reward — never an
     easy 60% in the first area */
  if(ta.ears&&tb.ears&&merged.indexOf("earguard")<0)
    merged.push("earguard");
  var candidates=capAbilities(merged,99);
  var abilities=capAbilities(merged);
  var dropped=merged.filter(function(ab){return abilities.indexOf(ab)<0});
  return{
    /* the child is shown by its base species name (parent A's
       species), never by joining parent names with "×", so repeated
       fusion never makes the name longer */
    name:a.baseSpecies||a.species,
    droppedAbilities:dropped,candidates:candidates,
    traits:{body:ta.body,color:blend(ta.color,tb.color),
      eyes:Math.max(ta.eyes,tb.eyes),
      horns:ta.horns||tb.horns,wings:ta.wings||tb.wings,
      ears:ta.ears||tb.ears,lantern:ta.lantern||tb.lantern,
      bandage:ta.bandage||tb.bandage,hair:ta.hair||tb.hair,
      translucent:ta.translucent&&tb.translucent},
    abilities:abilities};
}
/* 2D monster portrait for dock / cards / swap. The icon draws the
   individual's own traits — for a chimera that is the merged form
   (blended colour, both parents' appendages), exactly what the
   fusion preview showed and what the 3D mesh wears. The dex and the
   recruit popup draw the plain species traits instead, because they
   describe the species / a plain individual. */
function iconTraits(m){
  if(!m)return null;
  return m.traits||speciesTraitsByName(m.baseSpecies||m.name||m.species);
}
function iconKey(m){
  var tr=m.traits||{};
  return m.id+":"+m.species+":"+tr.body+":"+tr.color+":"+tr.eyes+":"+
    (tr.horns?1:0)+(tr.wings?1:0)+(tr.ears?1:0)+(tr.lantern?1:0)+
    (tr.bandage?1:0)+(tr.hair?1:0)+(tr.translucent?1:0);
}
function shadeCss(hex,amt){
  var r=(hex>>16)&255,g=(hex>>8)&255,b=hex&255,t=amt<0?0:255,k=Math.abs(amt);
  function m(c){return Math.round(c+(t-c)*k)}
  return "rgb("+m(r)+","+m(g)+","+m(b)+")";
}
function drawPreview(canvas,tr){
  if(!canvas||!tr)return;
  var ctx=canvas.getContext("2d"),W=canvas.width,H=canvas.height;
  ctx.clearRect(0,0,W,H);
  var cx=W/2,cy=H*0.58,r=Math.min(44,H*0.3);
  ctx.fillStyle="rgba(0,0,0,.45)";
  ctx.beginPath();ctx.ellipse(cx,cy+r*0.95,r*0.9,r*0.22,0,0,7);ctx.fill();
  var col=colorCss(tr.color);
  /* body top (in r units) so ears / horns / hair sit ON the body
     instead of floating above low bodies like the slime or dog */
  var bodyTop=tr.body==="slime"?-0.5:tr.body==="dog"?-0.62:
    (tr.body==="nurse"||tr.body==="mummy")?-1.18:
    tr.body==="sludge"?-1.0:-0.98;
  var appDy=Math.min(0.5,Math.max(0,bodyTop+0.98))*r;
  var faceDy=(tr.body==="slime"?0.16:tr.body==="dog"?0.06:0)*r;
  var lum=(0.2126*((tr.color>>16)&255)+0.7152*((tr.color>>8)&255)+
    0.0722*(tr.color&255))/255;
  var faceCol=lum<0.3?"#e9f4e6":"#10161a";
  ctx.save();
  if(tr.translucent)ctx.globalAlpha=0.82;
  if(tr.wings){
    ctx.fillStyle="rgba(40,36,60,.9)";
    [-1,1].forEach(function(side){
      ctx.beginPath();
      ctx.moveTo(cx+side*r*0.55,cy-r*0.25);
      ctx.quadraticCurveTo(cx+side*r*1.7,cy-r*1.15,cx+side*r*1.55,cy+r*0.25);
      ctx.quadraticCurveTo(cx+side*r*1.05,cy+r*0.05,cx+side*r*0.6,cy+r*0.45);
      ctx.closePath();ctx.fill();
    });
  }
  if(tr.ears){
    ctx.fillStyle=col;
    [-1,1].forEach(function(side){
      ctx.beginPath();
      ctx.moveTo(cx+side*r*0.62,cy-r*0.72+appDy);
      ctx.lineTo(cx+side*r*0.95,cy-r*1.45+appDy);
      ctx.lineTo(cx+side*r*0.18,cy-r*1.02+appDy);
      ctx.closePath();ctx.fill();
    });
  }
  if(tr.horns){
    ctx.fillStyle="#e8e2cc";
    [-1,1].forEach(function(side){
      ctx.beginPath();
      ctx.moveTo(cx+side*r*0.5,cy-r*0.85+appDy);
      ctx.quadraticCurveTo(cx+side*r*0.95,cy-r*1.5+appDy,cx+side*r*0.72,cy-r*1.62+appDy);
      ctx.quadraticCurveTo(cx+side*r*0.62,cy-r*1.15+appDy,cx+side*r*0.28,cy-r*0.95+appDy);
      ctx.closePath();ctx.fill();
    });
  }
  /* body as a Path2D so bandages can be clipped to the silhouette */
  var body=new Path2D();
  if(tr.body==="sludge"){
    body.moveTo(cx-r*1.05,cy+r*0.9);
    body.quadraticCurveTo(cx-r*1.1,cy-r*0.5,cx-r*0.45,cy-r*0.95);
    body.quadraticCurveTo(cx-r*0.1,cy-r*1.3,cx+r*0.35,cy-r*0.9);
    body.quadraticCurveTo(cx+r*1.05,cy-r*0.45,cx+r*0.95,cy+r*0.9);
    body.quadraticCurveTo(cx+r*0.5,cy+r*0.62,cx+r*0.28,cy+r*0.92);
    body.quadraticCurveTo(cx,cy+r*0.6,cx-r*0.3,cy+r*0.92);
    body.quadraticCurveTo(cx-r*0.62,cy+r*0.62,cx-r*1.05,cy+r*0.9);
    body.closePath();
  }else if(tr.body==="nurse"||tr.body==="mummy"){
    body.ellipse(cx,cy-r*0.1,r*0.72,r*1.08,0,0,7);
  }else if(tr.body==="dog"){
    body.ellipse(cx,cy+r*0.12,r*1.02,r*0.78,0,0,7);
  }else if(tr.body==="slime"){
    /* partner slime: a wide, round blue jelly mound — domed top,
       gently curved bottom, two small side bumps. No pointed
       teardrop tip, no white bubbles. */
    body.ellipse(cx-r*1.14,cy+r*0.42,r*0.27,r*0.32,0,0,7);
    body.ellipse(cx+r*1.14,cy+r*0.42,r*0.27,r*0.32,0,0,7);
    body.moveTo(cx-r*1.26,cy+r*0.34);
    body.ellipse(cx,cy+r*0.34,r*1.26,r*0.84,0,Math.PI,0,false);
    body.quadraticCurveTo(cx,cy+r*1.18,cx-r*1.26,cy+r*0.34);
    body.closePath();
  }else{
    body.ellipse(cx,cy,r*0.92,r*0.98,0,0,7);
  }
  var grad=ctx.createLinearGradient(0,cy-r*1.25,0,cy+r);
  grad.addColorStop(0,shadeCss(tr.color,0.14));
  grad.addColorStop(1,shadeCss(tr.color,-0.34));
  ctx.fillStyle=grad;
  ctx.fill(body);
  ctx.strokeStyle="rgba(255,255,255,.16)";
  ctx.lineWidth=Math.max(1,r*0.045);
  ctx.stroke(body);
  if(tr.body==="slime"&&tr.color===0x4fc3d9){
    /* partner slime cheeks only; no white bubble highlight */
    ctx.fillStyle="rgba(255,157,180,.65)";
    [-1,1].forEach(function(side){
      ctx.beginPath();
      ctx.ellipse(cx+side*r*0.7,cy+r*0.36,r*0.2,r*0.11,0,0,7);ctx.fill();
    });
  }
  if(tr.hair){
    ctx.fillStyle="rgba(16,14,18,.92)";
    ctx.beginPath();
    ctx.ellipse(cx,cy-r*0.62+appDy,r*0.78,r*0.62,0,Math.PI,0);
    ctx.fill();
    [-1,1].forEach(function(side){
      ctx.fillRect(cx+side*r*0.78-r*0.14,cy-r*0.7+appDy,r*0.28,r*1.35);
    });
  }
  if(tr.bandage){
    ctx.save();
    ctx.clip(body);
    ctx.strokeStyle="rgba(240,234,214,.85)";ctx.lineWidth=Math.max(2,r*0.13);
    for(var i=-1;i<=1;i++){
      ctx.beginPath();
      ctx.moveTo(cx-r*0.9,cy+i*r*0.42-r*0.2);
      ctx.lineTo(cx+r*0.9,cy+i*r*0.42+r*0.2);
      ctx.stroke();
    }
    ctx.restore();
  }
  if(tr.lantern){
    var lg=ctx.createRadialGradient(cx+r*0.95,cy+r*0.25,2,cx+r*0.95,cy+r*0.25,r*0.85);
    lg.addColorStop(0,"rgba(255,214,140,.95)");
    lg.addColorStop(1,"rgba(255,214,140,0)");
    ctx.fillStyle=lg;
    ctx.beginPath();ctx.arc(cx+r*0.95,cy+r*0.25,r*0.85,0,7);ctx.fill();
    ctx.fillStyle="#f2c063";
    ctx.beginPath();ctx.ellipse(cx+r*0.95,cy+r*0.25,r*0.3,r*0.4,0,0,7);ctx.fill();
  }
  /* eyes + mouth; pale on dark bodies so the face never vanishes */
  if(tr.eyes===1){
    ctx.fillStyle="#f4f1e4";
    ctx.beginPath();ctx.ellipse(cx,cy-r*0.18+faceDy,r*0.34,r*0.4,0,0,7);ctx.fill();
    ctx.fillStyle="#10161a";
    ctx.beginPath();ctx.ellipse(cx,cy-r*0.18+faceDy,r*0.15,r*0.2,0,0,7);ctx.fill();
  }else{
    ctx.fillStyle=faceCol;
    [-1,1].forEach(function(side){
      ctx.beginPath();
      ctx.ellipse(cx+side*r*0.34,cy-r*0.18+faceDy,r*0.11,r*0.17,0,0,7);ctx.fill();
    });
  }
  ctx.strokeStyle=lum<0.3?"rgba(233,244,230,.9)":"rgba(10,16,20,.8)";
  ctx.lineWidth=Math.max(1.6,r*0.06);
  ctx.beginPath();
  ctx.arc(cx,cy+r*0.3+faceDy,r*0.24,0.25,Math.PI-0.25);
  ctx.stroke();
  ctx.restore();
}
var partyTab=null; /* 記録 / ヒント tabs: closed until pressed */
function monStateText(m){
  if(m.leftParty)return t("離脱中");
  if(m.deployed&&m.resting)return t("💤休憩中");
  if(m.deployed)return t("配置中");
  if(m.location==="standby")return t("待機中");
  return t("手持ち");
}
function abilityIcons(m){
  return capAbilities(m.abilities).map(function(a){
    return '<span class="abIcon" title="'+esc(abName(a))+'">'+
      esc(t(ABILITIES[a].short).split(" ")[0])+"</span>";
  }).join("");
}
function monCard(m){
  var cls="monCard"+(m.deployed?" deployed":"")+
    (fuseSel.a===m.id?" selA":"")+(fuseSel.b===m.id?" selB":"")+
    (swapSel.standby===m.id||swapSel.hand===m.id?" swapSel":"");
  var h='<div class="'+cls+'" data-mon-id="'+m.id+'" role="button" '+
    'aria-label="'+esc(monDispName(m))+'">';
  h+='<canvas class="monIcon" width="96" height="72" data-icon-id="'+m.id+'"></canvas>';
  h+='<div class="monMain"><div class="monName">'+esc(monDispName(m))+
     (fuseSel.a===m.id?' <span class="parentTag tagA">'+esc(t("親A"))+"</span>":
      fuseSel.b===m.id?' <span class="parentTag tagB">'+esc(t("親B"))+"</span>":"")+
     "</div>";
  h+='<div class="monShort">'+abilityIcons(m)+
     '<span class="monRange">◉'+monRange(m).toFixed(1)+"m</span></div>";
  h+='<div class="monState">'+esc(monStateText(m))+
     (m.partner?esc(t("・🔒相棒")):"")+"</div></div>";
  if(m.location==="hand"){
    if(m.partner)
      h+='<button class="miniBtn" disabled>'+esc(t("🔒"))+"</button>";
    else if(standbyMons().length)
      h+='<button class="miniBtn'+(swapSel.hand===m.id?" primary":"")+
         '" data-act="swapHand" data-id="'+m.id+'">'+
         esc(t(swapSel.hand===m.id?"入れ替え ✓":"入れ替え"))+"</button>";
  }else if(m.location==="standby"){
    if(handMons().length<handCapacity())
      h+='<button class="miniBtn primary" data-act="joinHand" data-id="'+
         m.id+'">'+esc(t("手持ちへ"))+"</button>";
    else
      h+='<button class="miniBtn'+(swapSel.standby===m.id?" primary":"")+
         '" data-act="swapStandby" data-id="'+m.id+'">'+
         esc(t(swapSel.standby===m.id?"入れ替え ✓":"入れ替え"))+"</button>";
  }
  return h+"</div>";
}
function undiscoveredFusionHint(selA,selB){
  /* One small line, only when a currently-possible pair would birth
     a boss species that has never joined (not yet registered in the
     dex as an ally) — and then the result is named outright.
     Normal fusion never births a new species: the child is a chimera
     of parent A's species (name/body stay parent A's, colour,
     appendages and abilities merge), so an undiscovered normal
     combination must never be hinted as a "new monster". The partner
     slime (なれのはて) is deliberately not hinted here. */
  var pool=party.filter(function(m){
    return !m.leftParty&&!m.partner&&m.species!=="なれのはて"&&
      m.species!=="夜の納棺師"});
  for(var i=0;i<pool.length;i++)for(var j=i+1;j<pool.length;j++){
    var a=pool[i],b=pool[j];
    if(selA&&selB&&((a.id===selA.id&&b.id===selB.id)||
       (a.id===selB.id&&b.id===selA.id)))continue;
    var recipe=recipeKind(a,b);
    if(!recipe)continue;
    var rec=BOSS_RECIPES[recipe];
    if(!rec.unlocked()||ownsSpeciesName(rec.name))continue;
    if(everOwned(rec.name)||
       (typeof fusedSpecies!=="undefined"&&fusedSpecies[rec.name]))continue;
    return tf("{a}と{b}を合わせると、{name}が生まれるかも。",
      {a:monDispName(a),b:monDispName(b),name:dispName(rec.name)});
  }
  return "";
}
function bossHintHtml(){
  var rows=[
    ["director","docF2Boss","手術室 1"],
    ["surgeon","docF3Surgeon","資料室"],
    ["socho","docF3Socho","院長室"]];
  var h='<div style="color:#ffd9a0">'+esc(t("✦ ボスの仲間化"))+'</div>';
  rows.forEach(function(r){
    var rec=BOSS_RECIPES[r[0]];
    if(ownsSpeciesName(rec.name))
      h+="<div>"+esc(tf("・{name}は、既に仲間だ。",{name:dispName(rec.name)}))+"</div>";
    else if(docsRead[r[1]]||rec.unlocked())
      h+="<div>・<b>"+esc(everOwned(rec.name)?dispName(rec.name):"？？？")+"</b> ＝ "+esc(dispCond(maskSpeciesNames(rec.cond)))+
        (rec.unlocked()?"":"（"+esc(t(rec.lockText))+"）")+"</div>";
    else
      h+="<div>"+esc(tf("・？？？（ヒント：{room}の書類）",{room:t(r[2])}))+"</div>";
  });
  if(ownsSpeciesName("夜の納棺師"))
    h+="<div>"+esc(tf("・{name}は、既に仲間だ。",{name:dispName("夜の納棺師")}))+"</div>";
  else if(docsRead.docMorgue||hiddenClear||(typeof trueEndCleared!=="undefined"&&trueEndCleared))
    h+="<div>"+t("・<b>夜の納棺師</b>は配合では生まれない。夜明けを見た者が、もう一度この病院へ戻る時、彼は何も言わず同行する。")+"</div>";
  else
    h+="<div>"+esc(t("・？？？（ヒント：地下・霊安室の書類）"))+"</div>";
  return h;
}
function partyTabsHtml(){
  return '<div class="tabRow">'+
    '<button class="tabBtn'+(partyTab==="log"?" on":"")+'" data-act="partyTab" data-id="log">'+esc(t("記録"))+'</button>'+
    '<button class="tabBtn'+(partyTab==="hint"?" on":"")+'" data-act="partyTab" data-id="hint">'+esc(t("ヒント"))+'</button>'+
    "</div>";
}
/* The record/hint panel renders in flow inside the standby area
   instead of floating over the whole card: as an overlay it
   covered the hand cards and the fuse button, so the primary
   action was unreachable until the panel was closed. In flow,
   the fusion panel and its buttons stay visible and tappable
   while the panel is open, and the panel gets its own close
   button (tapping the same tab again also closes it). */
function partyTabPanelHtml(){
  if(partyTab==="log"){
    return '<div class="tabPanel">'+
      DOCS.map(function(d){
        return "<div>"+esc(docsRead[d.id]?
          tf("📄 {title}（読了）",{title:t(d.title)}):
          tf("📄 ？？？ ― {room} で読める",{room:t(d.room)}))+"</div>";
      }).join("")+
      '<div style="color:#9fb4a8">'+esc(t("本文と図鑑は「記録」画面で読める。"))+'</div>'+
      '<button class="tabPanelClose" data-act="partyTab" data-id="log">'+
      esc(t("とじる"))+"</button></div>";
  }else if(partyTab==="hint"){
    return '<div class="tabPanel">'+
      "<div>"+esc(t("2体選んで合体。能力は最大4つまで受け継ぐ。円は広く、迎撃は強く、ひび割れにくい。"))+"</div>"+
      bossHintHtml()+
      '<button class="tabPanelClose" data-act="partyTab" data-id="hint">'+
      esc(t("とじる"))+"</button></div>";
  }
  return "";
}
function renderParty(){
  var hand=handMons(),standby=standbyMons();
  var viaNare=partyOpenVia==="nare";
  $("partyTitle").textContent=viaNare?
    tf("{name}のそば",{name:dispName("なれのはて")}):t("培養液の部屋");
  $("partyInfo").textContent=tf("手持ち {a}/{b}　待機 {c}　配置 {d}/{e}",
    {a:hand.length,b:handCapacity(),c:standby.length,
     d:deployedCount(),e:MAX_DEPLOY});
  var swS=monById(swapSel.standby),swH=monById(swapSel.hand);
  var h='<div class="partyColHead"><span>'+esc(t("手持ち"))+
    '</span><span class="partyTapHint">'+
    esc(t("タップで親に選ぶ・長押しで詳細"))+"</span></div>"+
    '<div class="monGrid handGrid">'+
    hand.map(monCard).join("")+"</div>";
  if(swS&&swH)
    h+='<button class="swapGoBtn" data-act="doSwap">'+
      esc(tf("{a} ⇄ {b}　入れ替える",
        {a:monDispName(swH),b:monDispName(swS)}))+"</button>";
  h+='<div class="partyColHead"><span>'+esc(t("待機中"))+
    " "+standby.length+"</span></div>"+
    '<div class="standbyScroll">'+
    (partyTab?partyTabPanelHtml():
      '<div class="monGrid standbyGrid">'+
      (standby.length?standby.map(monCard).join(""):
        '<p class="partyEmpty">'+esc(t("待機中の子はいない"))+"</p>")+
      "</div>")+
    "</div>";
  $("partyList").innerHTML=h;
  var fa=$("fuseArea");
  if(party.length<2){
    fa.innerHTML='<div class="fuseBox"><p class="partyEmpty">'+
      esc(tf("合体には仲間が2体必要（今 {n} 体）",{n:party.length}))+
      "</p></div>";
  }else{
    var a=monById(fuseSel.a),b=monById(fuseSel.b);
    var hint=undiscoveredFusionHint(a,b);
    var hintHtml=hint?'<p class="fuseHint">'+esc(hint)+"</p>":"";
    var fh='<div class="fuseBox">';
    if(a&&b){
      var recipe=recipeKind(a,b);
      var rec=recipe?BOSS_RECIPES[recipe]:null;
      var recOwned=rec&&ownsSpeciesName(rec.name);
      var recLocked=rec&&!rec.unlocked();
      var nareFuse=a.species==="なれのはて"||b.species==="なれのはて";
      var partnerFuse=(a.partner&&a.species==="アオスライム")||
                      (b.partner&&b.species==="アオスライム");
      var restoredFuse=(a.partner&&a.restored)||(b.partner&&b.restored);
      var ominousFuse=partnerFuse&&!restoredFuse;
      var prev=restoredFuse?
        {traits:SPECIES.slime.traits,name:"アオスライム",abilities:["speed"]}:
        ominousFuse?
        {traits:{body:"sludge",color:0x070908,eyes:1,horns:false,wings:false,
          ears:false,lantern:false,bandage:false,hair:false,translucent:false},
         name:"？？？",abilities:[]}:
        nareFuse?
        {traits:SPECIES.nare.traits,name:"なれのはて",abilities:["nare","speed","calm"]}:
        rec?
        {traits:SPECIES[rec.species].traits,name:rec.name,abilities:rec.abilities}:
        fusionPreview(a,b);
      var note="";
      if(restoredFuse)note=t("アオスライムは、もう合体はしたくないらしい……。");
      else if(nareFuse)note=t("なれのはては、誰と配合しても「なれのはて」になる。相手は消費される。");
      else if(partnerFuse)note=t("相棒のアオスライムが、震えている……。");
      var nokanFuse=a.species==="夜の納棺師"||b.species==="夜の納棺師";
      if(nokanFuse)note=t("夜の納棺師は、何も言わず首を振った。");
      if(rec&&recLocked)
        note=tf("{name}の配合条件：{cond}／{lock}。",
          {name:dispName(rec.name),cond:dispCond(rec.cond),
           lock:t(rec.lockText)});
      else if(rec&&recOwned)
        note=tf("{name}は既に仲間だ。再配合はできない。",
          {name:dispName(rec.name)});
      else if(rec)
        note=tf("配合条件：{cond}――ボス配合ができる！",
          {cond:dispCond(rec.cond)});
      var range=rec?rangeForName(rec.name,rec.abilities):
        nareFuse?rangeForName("なれのはて",prev.abilities):
        ((fuseAbSel&&fuseAbSel.length===4?fuseAbSel:prev.abilities)
          .indexOf("range")>=0?5.2:4.4)+
          chimeraRangeBonus(Math.max(a.depth,b.depth)+1);
      fh+='<div class="fuseParents">'+
        esc(monDispName(a))+" × "+
        esc(monDispName(b))+"</div>"+
        '<div id="fusePreview"><canvas id="fuseCanvas" width="160" height="132"></canvas>'+
        '<div class="fusePrevMain">'+
        '<div class="monName">'+esc(rec||nareFuse||partnerFuse?dispName(prev.name):tf("{name}（キメラ）",{name:dispName(prev.name)}))+"</div>"+
        (function(){
          var cand=prev.candidates||prev.abilities;
          if(ominousFuse)
            return '<div class="monShort">'+esc(t("……形が、崩れていく"))+"</div>";
          if(cand.length<=4){
            fuseAbSel=null;fuseAbKey="";
            return '<div class="monShort">'+
              esc(capAbilities(prev.abilities).map(abShort).join("　"))+"</div>";
          }
          var key=fuseSel.a+"|"+fuseSel.b;
          if(fuseAbKey!==key){fuseAbKey=key;fuseAbSel=prev.abilities.slice()}
          return '<div class="monState">'+esc(
              tf("残す特性を4つ選ぶ（{n}/4）長押しで説明",
                {n:fuseAbSel.length}))+"</div>";
        })()+
        (ominousFuse?"":'<div class="monState">'+
          esc(tf("安全地帯 半径{r}m",{r:range.toFixed(1)}))+
          (rec||nareFuse?"":"　"+esc(t("✦ 円が広い　迎撃が速い　ひび割れにくい")))+
          "</div>")+
        "</div></div>"+
        (function(){
          var cand=prev.candidates||prev.abilities;
          if(ominousFuse||cand.length<=4||!fuseAbSel)return "";
          return '<div class="abChips">'+cand.map(function(ab){
            var on=fuseAbSel.indexOf(ab)>=0;
            return '<button type="button" class="abChip'+(on?" on":" off")+
              '" data-act="abChip" data-ab="'+ab+'">'+esc(abShort(ab))+
              (on?"":'<span class="abGone">'+esc(t("消える"))+"</span>")+
              "</button>"}).join("")+"</div>";
        })()+
        (note?'<p class="fuseNote">'+esc(note)+"</p>":"")+
        hintHtml+
        (nokanFuse?
          '<button class="bigBtn fuseGoBtn" disabled>'+esc(t("合体できない"))+"</button>":
         rec&&(recLocked||recOwned)?
          '<button class="bigBtn fuseGoBtn" disabled>'+
            esc(recOwned?tf("{name}は既に仲間",{name:dispName(rec.name)}):t(rec.lockText))+"</button>":
          (function(){
            var cand=prev.candidates||prev.abilities;
            var needPick=cand.length>4&&!recipe&&!nareFuse&&!partnerFuse;
            var ok=!needPick||(fuseAbSel&&fuseAbSel.length===4);
            return '<div class="fuseBtnRow">'+
              '<button class="bigBtn fuseGoBtn" data-act="doFuse"'+
              (ok?"":" disabled")+'>'+
              esc(t(ok?(recipe?"ボス配合する":"キメラ合体する"):
                "特性を4つ選ぶ"))+"</button>"+
              '<button class="fuseCancelBtn" data-act="fuseCancel">'+
              esc(t("合体をやめる"))+"</button></div>";
          })());
    }else{
      fh+='<div class="fuseParents">'+
        esc(a?monDispName(a):"？")+" × "+
        esc(b?monDispName(b):"？")+"</div>"+
        '<div class="fusePlaceholder"><span>'+
        esc(tf("親をあと {n} 体選ぶ",{n:2-((a?1:0)+(b?1:0))}))+
        "</span><small>"+
        esc(t("2体選んで合体。能力は最大4つまで受け継ぐ。円は広く、迎撃は強く、ひび割れにくい。"))+
        "</small></div>"+
        hintHtml+
        '<button class="bigBtn fuseGoBtn" disabled>'+
        esc(t("キメラ合体する"))+"</button>";
    }
    fh+="</div>";
    fa.innerHTML=fh;
    var cv=$("fuseCanvas");
    if(cv&&a&&b){
      var pv=(a.partner&&a.restored)||(b.partner&&b.restored)?SPECIES.slime.traits:
        (a.partner&&a.species==="アオスライム")||(b.partner&&b.species==="アオスライム")?
          {body:"sludge",color:0x070908,eyes:1,horns:false,wings:false,ears:false,
           lantern:false,bandage:false,hair:false,translucent:false}:
        a.species==="なれのはて"||b.species==="なれのはて"?SPECIES.nare.traits:
        rec?SPECIES[rec.species].traits:
        fusionPreview(a,b).traits;
      drawPreview(cv,pv);
    }
  }
  $("partyTabs").innerHTML=partyTabsHtml();
  document.querySelectorAll("#partyScreen .monIcon").forEach(function(cv){
    var m=monById(+cv.getAttribute("data-icon-id"));
    if(m)drawPreview(cv,iconTraits(m));
  });
}

/* ---- talking to a standby monster: swap only, nothing else.
   Fusion opens only from the culture fluid itself (or nare). ---- */
var swapTargetId=null;
function openSwap(m){
  if(slimeMode){toast("スライムと一緒モードでは入れ替えできない。",2.6);return}
  clearInputs();
  if(state!=="playing"||!m)return;
  swapTargetId=m.id;state="party";
  if(document.exitPointerLock)document.exitPointerLock();
  renderSwap();
  $("swapScreen").classList.remove("hidden");
}
function closeSwap(){
  $("swapScreen").classList.add("hidden");
  swapTargetId=null;
  if(state==="party")state="playing";
  refreshSelectedUI();
}
function renderSwap(){
  var target=monById(swapTargetId);
  if(!target){closeSwap();return}
  $("swapTarget").innerHTML=
    '<canvas class="monIcon" width="96" height="72" data-icon-id="'+target.id+'"></canvas>'+
    '<div class="monName">'+esc(monDispName(target))+"</div>"+
    '<div class="monShort">'+esc(capAbilities(target.abilities).map(abShort).join("　"))+"</div>";
  var hand=handMons(),left=leftPartner(),h="";
  hand.forEach(function(m){
    var locked=m.partner||m.species==="なれのはて";
    h+='<button class="swapSlot" data-swap-id="'+m.id+'"'+(locked?" disabled":"")+">"+
      '<canvas width="96" height="72" data-icon-id="'+m.id+'"></canvas>'+
      "<span><span class=\"swapName\">"+esc(monDispName(m))+"</span><br>"+
      '<span class="swapSub">'+esc(locked?t("🔒 入れ替え不可"):
        capAbilities(m.abilities).map(abShort).join("　")+"　"+monStateText(m))+
        "</span></span></button>";
  });
  if(left){
    h+='<button class="swapSlot" disabled>'+
      '<canvas width="96" height="72" data-icon-id="'+left.id+'"></canvas>'+
      '<span><span class="swapName">'+esc(monDispName(left))+"</span><br>"+
      '<span class="swapSub">'+esc(t("🔒 離脱中・入れ替え不可"))+'</span></span></button>';
  }
  for(var i=hand.length+(left?1:0);i<MAX_HAND;i++){
    h+='<button class="swapSlot" data-swap-empty="1">'+
      '<canvas width="96" height="72"></canvas>'+
      '<span><span class="swapName">'+esc(t("空き"))+'</span><br>'+
      '<span class="swapSub">'+esc(t("タップで手持ちへ"))+'</span></span></button>';
  }
  $("swapSlots").innerHTML=h;
  document.querySelectorAll("#swapScreen canvas[data-icon-id]").forEach(function(cv){
    var m=monById(+cv.getAttribute("data-icon-id"));
    if(m)drawPreview(cv,iconTraits(m));
  });
}
function performSwap(outgoing){
  var incoming=monById(swapTargetId);
  if(!incoming||incoming.location!=="standby")return;
  if(outgoing){
    if(outgoing.partner||outgoing.species==="なれのはて")return;
    if(outgoing.deployed)hideFromField(outgoing);
    outgoing.location="standby";
  }
  incoming.location="hand";
  incoming.mesh.visible=false;incoming.label.visible=false;
  incoming.light.intensity=0;setAllyLabel(incoming);
  selectedId=incoming.id;
  swapSel={standby:null,hand:null};
  layoutStandby();
  SFX.pickup();
  toast(tf("{name} が手持ちに入った。{note}",{name:monDispName(incoming),
    note:outgoing?tf("{name} は培養槽で待機するよ。",
      {name:monDispName(outgoing)}):""}),3);
  closeSwap();
  autosave();
}
$("btnCloseSwap").addEventListener("click",closeSwap);
$("swapScreen").addEventListener("click",function(e){
  var slot=e.target.closest(".swapSlot");if(!slot||slot.disabled)return;
  initAudio();
  if(slot.getAttribute("data-swap-empty"))performSwap(null);
  else performSwap(monById(+slot.getAttribute("data-swap-id")));
});
function doSwap(){
  var incoming=monById(swapSel.standby),outgoing=monById(swapSel.hand);
  if(!incoming||!outgoing||outgoing.partner)return;
  if(outgoing.deployed)hideFromField(outgoing); /* auto-recall before standby */
  outgoing.location="standby";
  incoming.location="hand";
  incoming.mesh.visible=false;incoming.label.visible=false;
  incoming.light.intensity=0;setAllyLabel(incoming);
  selectedId=incoming.id;
  swapSel={standby:null,hand:null};
  layoutStandby();
  SFX.pickup();
  toast(tf("{name} が手持ちに入った。{note}",{name:monDispName(incoming),
      note:tf("{name} は培養槽で待機するよ。",{name:monDispName(outgoing)})}),3);
  renderParty();refreshSelectedUI();
  autosave();
}

/* ---- partner slime: 5 warnings, then 「なれのはて」 ---- */
var SLIME_WARNINGS=[
 "「やだ……ぼくは相棒だよ。\nいっしょに帰るって、約束したじゃん。」",
 "「ねえ、聞いてる？\nぼくを、ほかの子と混ぜないで。こわいよ。」",
 "「やめて。やめてってば。\nぼくは、ぼくのままでいたいのに……」",
 "「……どうして。ぼく、ずっとそばにいたのに。\nねえ、ねえ、ねえ……」",
 "「や、だ……ぼ、くは……\nあ、い、ぼ……う……」"
];
var pendingWarn=null;
function ownsNare(){return party.some(function(m){return m.species==="なれのはて"})}
/* partner dialogue is strictly split by state:
   slime = normal partner lines / nare = unintelligible moans only,
   never a slime line / restored = awkward, distant lines */
function partnerState(){
  var p=null;
  party.forEach(function(m){if(m.partner)p=m});
  if(!p)return "slime";
  if(p.species==="なれのはて")return "nare";
  if(p.restored)return "restored";
  return "slime";
}
var TEMPTATION_TEXT="（培養槽の液面に、文字が浮かんだ気がした。）\n\n"+
 "「相棒をキメラにすれば、『なれのはて』が生まれる。\n"+
 "能力『培養の泥』――迎撃と安全地帯の感知範囲は、どのモンスターよりも広い。\n"+
 "その範囲の中で話しかければ、培養液の部屋まで戻らなくても、その場でキメラ合体ができる。」\n\n"+
 "それでも、合体をやめますか？";
function startPartnerWarn(a,b){
  clearInputs();
  pendingWarn={aId:a.id,bId:b.id,step:1,tempted:false,tempting:false};
  state="warn";
  renderWarn();
  $("warnScreen").classList.remove("hidden");
  SFX.moan();
}
function renderWarn(){
  if(!pendingWarn)return;
  if(pendingWarn.tempting){
    $("warnTitle").textContent=t("培養槽の囁き");
    $("warnBody").textContent=t(TEMPTATION_TEXT);
    $("btnWarnProceed").textContent=t("合体を続ける");
    $("btnWarnCancel").textContent=t("やめる");
    $("warnDots").innerHTML="";
    return;
  }
  $("warnTitle").textContent=t("相棒スライム");
  $("warnBody").textContent=t(SLIME_WARNINGS[pendingWarn.step-1]);
  $("btnWarnProceed").textContent=
    t(pendingWarn.step>=5?"それでも強行する":"それでも配合する");
  $("btnWarnCancel").textContent=t("やめる");
  var dots="";
  for(var i=0;i<5;i++)
    dots+='<span class="'+(i<pendingWarn.step?"on":"")+'"></span>';
  $("warnDots").innerHTML=dots;
}
function cancelPartnerWarn(){
  if(pendingWarn&&!pendingWarn.tempted){
    /* temptation, once only: quitting is questioned a single time */
    pendingWarn.tempted=true;pendingWarn.tempting=true;
    renderWarn();
    SFX.moan();
    return;
  }
  pendingWarn=null;
  $("warnScreen").classList.add("hidden");
  state="party";
  renderParty();
  toast("やめた。アオスライムが、ほっとしたように跳ねた。",2.6);
}
function proceedPartnerWarn(){
  if(!pendingWarn)return;
  initAudio();
  if(pendingWarn.tempting){
    /* back to the slime's warnings, same step as before */
    pendingWarn.tempting=false;
    renderWarn();
    SFX.moan();
    return;
  }
  if(pendingWarn.step<5){
    pendingWarn.step++;
    renderWarn();
    SFX.moan();
    return;
  }
  var a=monById(pendingWarn.aId),b=monById(pendingWarn.bId);
  pendingWarn=null;
  $("warnScreen").classList.add("hidden");
  if(a&&b)executeNareFusion(a,b,true);
}
$("btnWarnProceed").addEventListener("click",proceedPartnerWarn);
$("btnWarnCancel").addEventListener("click",cancelPartnerWarn);
function executeNareFusion(a,b,forced){
  var parents=(a.baseSpecies||a.name)+" × "+(b.baseSpecies||b.name);
  var lineage=a.lineage.slice();
  b.lineage.forEach(function(n){if(lineage.indexOf(n)<0)lineage.push(n)});
  if(lineage.indexOf("なれのはて")<0)lineage.push("なれのはて");
  var depth=Math.max(a.depth,b.depth)+1;
  removeAlly(a);removeAlly(b);
  fuseSel={a:null,b:null};
  noteFusionSuccess(a,b,"なれのはて");
  var nare=createAlly("なれのはて","なれのはて",
    JSON.parse(JSON.stringify(SPECIES.nare.traits)),
    ["nare","speed","calm"],parents,"特殊","hand",lineage,depth,true);
  updateVaccineVisibility();
  if(gameCleared)applyVaccineObjective();
  selectedId=nare.id;
  layoutStandby();
  flickerT=Math.max(flickerT,2);
  if(forced){
    SFX.clunk();setTimeout(function(){SFX.moan()},700);
    closeParty();
    showStory(dispName("なれのはて"),[
      "培養槽の中で、相棒の形が崩れていく。\n声は、もう言葉にならなかった。",
      "ドロドロした泥のような体。崩れた形、泡、滴り。\nそれでも、それは手持ちの枠に収まって、こちらを見ている。",
      "なれのはてが、仲間になった。\n……たまに、うめき声のような声が聞こえる。"
    ],function(){
      state="playing";pokeDock();
      toast("なれのはて「……う、うぅ……」",3.5);
    });
  }else{
    SFX.moan();
    toast("誰と配合しても、結果は「なれのはて」だった。相手は消えてしまった。",3.6);
    renderParty();
  }
  refreshSelectedUI();
  autosave();
}

/* The restored slime waits at the exit that is actually usable in the
   current plot: the ground exit past the director's office once
   夜の総長 is beaten (表クリア), or the underground exit once
   夜の納棺師 is beaten (トゥルーエンド). It never waits at the ward
   emergency door (x=22) — that was the old plot's exit, and beyond it
   now lies the surgery area. */
function exitWaitSpot(){
  return hiddenClear?
    {x:42.6,z:61.2,rotY:0,under:true,
     obj:"地下の出口前で待つアオスライムと合流しよう",
     hint:"ヒント：地下霊安室の出口の前だよ。",
     place:"地下の出口の前"}:
    {x:75.2,z:1.7,rotY:Math.PI/2,under:false,
     obj:"院長室の奥の出口前で待つアオスライムと合流しよう",
     hint:"ヒント：院長室の奥、出口の前だよ。",
     place:"院長室の奥、出口の前"};
}
function placeLeftPartnerAtExit(m){
  var spot=exitWaitSpot();
  m.leftParty=true;m.location="left";m.deployed=true;
  m.stunT=0;m.cooldown=0;m.attackT=0;m.resting=false;
  m.homeX=m.x=m.tx=spot.x;m.homeZ=m.z=m.tz=spot.z;
  m.leftRotY=spot.rotY;m.leftUnder=spot.under;
  m.mesh.visible=true;m.label.visible=true;
  m.mesh.position.set(m.homeX,0.12,m.homeZ);
  m.mesh.rotation.y=spot.rotY;
  m.ring.visible=true;m.disc.visible=true;
  m.ring.position.x=m.homeX;m.ring.position.z=m.homeZ;
  m.disc.position.x=m.homeX;m.disc.position.z=m.homeZ;
  m.label.position.set(m.homeX,1.25,m.homeZ);
  m.label.userData.setText(monDispName(m),t("離脱中"),"#ffd9a0");
  objectiveOverride={kind:"leftPartner",
    target:{x:m.homeX,z:m.homeZ},hint:spot.hint};
  $("objectiveText").dataset.ja=spot.obj;
  $("objectiveText").textContent=t(spot.obj);
  pokeObjective(6);
  return spot;
}
function partnerLeavesForExit(){
  var m=null;
  party.forEach(function(mm){if(mm.partner&&mm.restored)m=mm});
  if(!m||m.leftParty)return null;
  m.reunited=false;
  var spot=placeLeftPartnerAtExit(m);
  if(fuseSel.a===m.id)fuseSel.a=null;
  if(fuseSel.b===m.id)fuseSel.b=null;
  if(swapSel.hand===m.id)swapSel.hand=null;
  var hand=handMons();
  selectedId=hand.length?hand[0].id:null;
  refreshSelectedUI();pokeDock();
  autosave();
  return spot;
}
function showRestoredRefusal(){
  $("partyScreen").classList.add("hidden");
  SFX.moan();
  var spot=partnerLeavesForExit()||exitWaitSpot();
  showStory(tf("{name} ― 離脱",{name:dispName("アオスライム")}),[
    "「……やだ。もう、混ざるのはやだ。」\nアオスライムは震えて、培養槽から目をそらした。",
    "次の瞬間、アオスライムは培養槽から離れていった。\n手持ちの枠からも、外れてしまった。回収も、再配置もできない。",
    tf("どうやらスライムは一人で出口へ向かったようだ。\n{place}で、少し離れて待っているらしい。\n……迎えに行こう。",{place:t(spot.place)})
  ],function(){
    state="playing";pokeDock();pokeObjective(6);
    toast(tf("アオスライムは離脱中。{place}で待っている。",{place:t(spot.place)}),4);
  });
}
function doFusion(){
  var a=monById(fuseSel.a),b=monById(fuseSel.b);
  if(!a||!b)return;
  if(a.species==="夜の納棺師"||b.species==="夜の納棺師"){
    toast("夜の納棺師は、何も言わず首を振った。",2.8);return;
  }
  if((a.partner&&a.restored)||(b.partner&&b.restored)){
    showRestoredRefusal();return;
  }
  if(a.species==="なれのはて"||b.species==="なれのはて"){
    executeNareFusion(a,b,false);return;
  }
  if((a.partner&&a.species==="アオスライム")||
     (b.partner&&b.species==="アオスライム")){
    startPartnerWarn(a,b);return;
  }
  var recipe=recipeKind(a,b);
  var rec=recipe?BOSS_RECIPES[recipe]:null;
  if(rec&&(!rec.unlocked()||ownsSpeciesName(rec.name))){
    toast(ownsSpeciesName(rec.name)?
      tf("{name}は既に仲間だ。再配合はできない。",{name:dispName(rec.name)}):
      tf("{name}は{lock}。",{name:dispName(rec.name),lock:t(rec.lockText)}),3);
    return;
  }
  var parents=(a.baseSpecies||a.name)+" × "+(b.baseSpecies||b.name);
  /* child joins the hand if either parent was in hand; two standby
     parents make a standby child. Freed hand slots stay open for swaps. */
  var childLoc=(a.location==="hand"||b.location==="hand")?"hand":"standby";
  var lineage=a.lineage.slice();
  b.lineage.forEach(function(n){if(lineage.indexOf(n)<0)lineage.push(n)});
  var depth=Math.max(a.depth,b.depth)+1;
  var prevNormal=rec?null:fusionPreview(a,b);
  removeAlly(a);removeAlly(b);
  fuseSel={a:null,b:null};
  noteFusionSuccess(a,b,rec?rec.name:prevNormal.name);
  if(rec){
    if(lineage.indexOf(rec.name)<0)lineage.push(rec.name);
    var bossAlly=createAlly(rec.name,rec.name,
      JSON.parse(JSON.stringify(SPECIES[rec.species].traits)),
      rec.abilities.slice(),parents,"ボス",childLoc,lineage,depth);
    if(childLoc==="hand")selectedId=bossAlly.id;
    layoutStandby();
    SFX.clunk();setTimeout(function(){SFX.bell()},400);
    setTimeout(function(){SFX.roar()},1100);
    flickerT=Math.max(flickerT,1.8);
    closeParty();
    showStory(tf("ボス配合 ― {name}",{name:dispName(rec.name)}),[
      "培養槽の光が、脈打つように膨らんだ。\n二つの影が溶け合い、大きな影が立ち上がる。",
      tf("<b>{name}</b>が、静かにこちらを見つめている。\nかつて行く手を阻んだ大きな怨霊が、今は仲間だ。",
        {name:dispName(rec.name)}),
      childLoc==="standby"?
        tf("手持ちが満杯のため、{name}は培養液の部屋で待機する。話しかけて入れ替えよう。",
          {name:dispName(rec.name)}):
        tf("{name}が手持ちに入った。広い安全地帯と強い迎撃で、守ってくれるはずだ。",
          {name:dispName(rec.name)})
    ],function(){
      state="playing";pokeDock();
      toast(tf("ボス「{name}」が仲間になった！",{name:dispName(rec.name)}),4);
    });
    refreshSelectedUI();
    autosave();
    return;
  }
  var prev=prevNormal;
  /* internal species stays "キメラ" so the child never blocks
     re-recruiting its parent species or posing as a boss; the
     displayed name is the base species name */
  var child=createAlly(prev.name,"キメラ",prev.traits,
    (prev.candidates&&prev.candidates.length>4&&fuseAbSel&&
     fuseAbSel.length===4)?fuseAbSel.slice():prev.abilities,
    parents,"キメラ",childLoc,lineage,depth);
  fuseAbSel=null;fuseAbKey="";
  if(childLoc==="hand")selectedId=child.id;
  layoutStandby();
  SFX.clunk();setTimeout(function(){SFX.heart(0.22)},350);
  setTimeout(function(){SFX.heart(0.26)},850);
  setTimeout(function(){SFX.moan();SFX.pickup()},1400);
  flickerT=Math.max(flickerT,1.6);
  toast(tf("培養槽の光が脈打つ……「{name}」が生まれた。じっとこちらを見つめている。",{name:monDispName(child)}),4.5);
  renderParty();refreshSelectedUI();
  autosave();
}
var partyPress=null,partyLongShown=false;
function showMonDetail(m){
  if(!m)return;
  $("monDetailBody").innerHTML=
    '<div class="monName">'+esc(monDispName(m))+"</div>"+
    '<div class="monState">'+esc(monStateText(m))+
    (m.rarityText?"　"+esc(dispRarity(m.rarityText)):"")+"</div>"+
    abilityLinesHtml(m.abilities)+rangeLineHtml(monRange(m))+
    '<div class="monState">'+esc(traitLabels(m.traits).join("・"))+
    (m.parents?"<br>"+esc(tf("親：{parents}",{parents:dispCond(m.parents)})):"")+
    (m.depth>0?"<br>"+esc(tf("系統：{lineage}",
      {lineage:m.lineage.map(dispName).join("＋")})):"")+
    (m.leftParty?"<br>"+esc(t("離脱中（回収も再配置もできない）")):
     m.partner?"<br>"+esc(t("🔒 相棒（手持ちから外せない）")):"")+
    (m.restored?"<br>"+esc(t("ワクチンで戻った。何か言いたそうに、こちらを見ている。")):"")+
    "</div>";
  $("monDetailPop").classList.remove("hidden");
}
function hideMonDetail(){$("monDetailPop").classList.add("hidden")}
$("btnCloseMonDetail").addEventListener("pointerdown",function(e){
  e.preventDefault();e.stopPropagation();hideMonDetail();
});
var chipPress=null;
$("partyScreen").addEventListener("pointerdown",function(e){
  var chip=e.target.closest(".abChip");
  if(chip){
    var ab=chip.getAttribute("data-ab");
    chipPress=setTimeout(function(){
      showMonDetail({name:abName(ab),species:"",abilities:[ab],
        traits:{},depth:0,location:"hand",rarityText:"",parents:null,
        lineage:[],leftParty:false,partner:false,restored:false});
    },450);
    return;
  }
  if(e.target.closest("button"))return;
  var card=e.target.closest(".monCard");if(!card)return;
  var press={id:e.pointerId,monId:+card.getAttribute("data-mon-id"),
    x:e.clientX,y:e.clientY,timer:null};
  press.timer=setTimeout(function(){
    if(partyPress===press){
      partyLongShown=true;showMonDetail(monById(press.monId));
    }
  },450);
  partyPress=press;
});
window.addEventListener("pointermove",function(e){
  if(!partyPress||e.pointerId!==partyPress.id)return;
  if(Math.hypot(e.clientX-partyPress.x,e.clientY-partyPress.y)>16&&!partyLongShown){
    clearTimeout(partyPress.timer);partyPress=null;
  }
});
window.addEventListener("pointerup",function(){
  if(chipPress){clearTimeout(chipPress);chipPress=null;hideMonDetail()}
});
function endPartyPress(e){
  if(!partyPress||e.pointerId!==partyPress.id)return;
  clearTimeout(partyPress.timer);partyPress=null;
  if(partyLongShown){partyLongShown=false;hideMonDetail()}
}
window.addEventListener("pointerup",endPartyPress);
window.addEventListener("pointercancel",endPartyPress);
$("partyScreen").addEventListener("contextmenu",function(e){e.preventDefault()});
$("partyScreen").addEventListener("click",function(e){
  var btn=e.target.closest("[data-act]");
  if(!btn){
    var card=e.target.closest(".monCard");
    if(!card)return;
    initAudio();
    var cid=+card.getAttribute("data-mon-id");
    var fm=monById(cid);
    if(!fm||fm.leftParty)return;
    if(fm.partner&&fm.restored){showRestoredRefusal();return}
    if(fuseSel.a===cid)fuseSel.a=null;
    else if(fuseSel.b===cid)fuseSel.b=null;
    else if(!fuseSel.a)fuseSel.a=cid;
    else if(!fuseSel.b)fuseSel.b=cid;
    else fuseSel.b=cid;
    renderParty();
    return;
  }
  var act=btn.getAttribute("data-act"),id=+btn.getAttribute("data-id");
  if(act==="partyTab"){
    var tab=btn.getAttribute("data-id");
    partyTab=partyTab===tab?null:tab;renderParty();return;
  }
  initAudio();
  if(act==="swapHand"){
    swapSel.hand=swapSel.hand===id?null:id;renderParty();
  }else if(act==="swapStandby"){
    swapSel.standby=swapSel.standby===id?null:id;renderParty();
  }else if(act==="joinHand"){
    var m=monById(id);if(!m||handMons().length>=handCapacity())return;
    m.location="hand";m.mesh.visible=false;m.label.visible=false;
    m.light.intensity=0;setAllyLabel(m);
    selectedId=m.id;swapSel={standby:null,hand:null};
    layoutStandby();SFX.pickup();
    toast(tf("{name} が手持ちに入った。",{name:monDispName(m)}),2.6);
    renderParty();refreshSelectedUI();
  }else if(act==="doSwap"){
    doSwap();
  }else if(act==="doFuse"){
    doFusion();
  }else if(act==="fuseCancel"){
    fuseSel={a:null,b:null};fuseAbSel=null;fuseAbKey="";renderParty();
  }else if(act==="abChip"){
    var ab=btn.getAttribute("data-ab");
    if(!fuseAbSel)fuseAbSel=[];
    var ai=fuseAbSel.indexOf(ab);
    if(ai>=0)fuseAbSel.splice(ai,1);
    else if(fuseAbSel.length<4)fuseAbSel.push(ab);
    else{toast("特性は4つまで。どれか外してね。",2.2);return}
    SFX.pickup();renderParty();
  }
});



/* ================= STORY / LOG =================
   Story text never auto-dismisses: manual next/skip, game paused while
   reading, and everything is recorded in the log for re-reading. */
var storyLog=[],storyState=null,logReturn=null,gameCleared=false;
var dexSeen={},ownedSpecies={},defeatedSpecies={},fusedSpecies={};
var DEX={
 "アオスライム":{color:0x4fc3d9,desc:SLIME_DEX_NORMAL},
 "ホウタイの患者":{color:0xd8d2bc,desc:"包帯まみれの患者の怨霊。よく見かける。配置中はスタミナが長持ちする。"},
 "チョウチンの影":{color:0xf2c063,desc:"提灯の明かりを宿す影。配置中は周囲を照らしてくれる。"},
 "ヒカリメ":{color:0xe8e4da,desc:"大きな目と角を持つレアな怨霊。怨霊の接近を早く知らせてくれる。"},
 "ヤミコウモリ":{color:0x6a5588,desc:"翼と耳を持つ少し珍しい怨霊。迎撃範囲がぐっと広い。"},
 "カゲイヌ":{color:0x39404e,desc:"影の犬。そばにいると心拍が落ち着き、怨霊に見つかりにくい。"},
 "白衣のナース":{color:0xd2d7ca,desc:"長い髪の白衣の怨霊。とてもレア。配置中はスタミナが長持ちする。"},
 "ヌイハリの患者":{color:0xcfc4a8,desc:"縫い目だらけの患者の怨霊。手術エリアにいる。配置中はスタミナが長持ちする。"},
 "モニターの目":{color:0x2e4a4a,desc:"心電図モニターのような大きな目。怨霊の接近を早く知らせてくれる。"},
 "マスイの影":{color:0x8a7ab8,desc:"麻酔の霧のような影。そばにいると心拍が落ち着き、見つかりにくい。"},
 "夜の院長":{color:0x8a7a8e,desc:"病棟エリアの主である大きな怨霊。病棟エリアを越えた後のボス配合でのみ仲間になる（条件は手術室の書類と配合ヒント）。安全地帯・迎撃とも通常より格段に強い。"},
 "夜の執刀医":{color:0x3f6b5e,desc:"手術エリアの主。手術エリアを越えた後のボス配合でのみ仲間になる（条件は資料室の書類と配合ヒント）。広く照らし、迎撃も強い。"},
 "夜の総長":{color:0x4a2432,desc:"院長室の主。夜の院長＋夜の執刀医のキメラ合体でのみ仲間になる。総長自身を倒した後でなければ合成できない。院長・執刀医よりさらに強い。"},
 "夜の納棺師":{color:0x14161c,desc:"地下霊安室の主。全てのボスの中で最も強い。配合では生まれない。夜明けを見た者がもう一度この病院へ戻る時、何も言わず同行する。安全地帯・迎撃・能力の全てが格別。"},
 "なれのはて":{color:0x2e3328,desc:"相棒の成れの果て。たまにうめき声のような聞き取れない声を発するが、何を言っているかはわからない。きっと生命の進化を遂げて私に感謝しているに違いない。能力「培養の泥」：配置すると迎撃・安全地帯の感知範囲がとても広く、その範囲の中で話しかけると、培養液の部屋まで戻らなくてもその場でキメラ合体ができる。"}
};
function addStoryLog(title,pages){
  var body=pages.join("\n\n").replace(/<[^>]+>/g,"");
  for(var i=0;i<storyLog.length;i++)
    if(storyLog[i].title===title){
      if(storyLog[i].body!==body){storyLog[i].body=body;autosave()}
      return;
    }
  storyLog.push({title:title,body:body});
  autosave();
}
function showStory(title,pages,onDone){
  clearInputs();
  addStoryLog(title,pages);
  storyState={title:title,pages:pages,idx:0,onDone:onDone||null};
  state="story";
  if(document.exitPointerLock)document.exitPointerLock();
  renderStory();
  $("storyScreen").classList.remove("hidden");
}
function renderStory(){
  if(!storyState)return;
  $("storyTitle").textContent=t(storyState.title);
  $("storyBody").innerHTML=t(storyState.pages[storyState.idx]);
  $("btnStoryNext").textContent=
    t(storyState.idx>=storyState.pages.length-1?"閉じる":"次へ →");
  $("btnStoryBack").disabled=storyState.idx<=0;
  var dots="";
  for(var i=0;i<storyState.pages.length;i++)
    dots+='<span class="'+(i===storyState.idx?"on":"")+'"></span>';
  $("storyDots").innerHTML=dots;
}
function endStory(){
  var done=storyState&&storyState.onDone;
  storyState=null;
  $("storyScreen").classList.add("hidden");
  if(done)done();
  else state="playing";
}
function storyNext(){
  if(!storyState)return;
  initAudio();SFX.pickup();
  if(storyState.idx>=storyState.pages.length-1)endStory();
  else{storyState.idx++;renderStory()}
}
function storySkip(){if(storyState){initAudio();endStory()}}
function storyBack(){
  if(!storyState||storyState.idx<=0)return;
  initAudio();SFX.pickup();storyState.idx--;renderStory();
}
$("btnStoryNext").addEventListener("click",storyNext);
$("btnStoryBack").addEventListener("click",storyBack);
$("btnStorySkip").addEventListener("click",storySkip);
var logTab=null; /* ストーリー / 書類 / 図鑑: closed until pressed */
function renderLog(){
  var tabs=[["howto","あそび方"],["story","ストーリー"],["docs","書類"],["dex","図鑑"]];
  var h='<div class="tabRow">'+tabs.map(function(tb){
    return '<button class="tabBtn'+(logTab===tb[0]?" on":"")+
      '" data-log-tab="'+tb[0]+'">'+esc(t(tb[1]))+"</button>";
  }).join("")+"</div>";
  if(logTab==="howto"){
    h+='<div class="tabPanel">';
    h+=HOWTO.map(function(e){
      return '<div class="logEntry"><h3>'+esc(t(e.title))+"</h3><p>"+
        esc(fillKeys(t(isTouch?(e.touch||e.body):(e.pc||e.body))))+"</p></div>";
    }).join("");
    h+="</div>";
  }else if(logTab==="story"){
    h+='<div class="tabPanel">';
    h+=storyLog.length?storyLog.map(function(e){
      return '<div class="logEntry"><h3>'+esc(t(e.title))+"</h3><p>"+
        esc(e.body.split("\n\n").map(function(p){return t(p)}).join("\n\n"))+
        "</p></div>";
    }).join(""):'<p style="color:#c9cdc4">'+esc(t("まだ記録はない。"))+"</p>";
    h+="</div>";
  }else if(logTab==="docs"){
    h+='<div class="tabPanel">';
    h+='<div class="secTitle">'+esc(t("書類（ボス配合の手がかり）"))+'</div>';
    h+=DOCS.map(function(d){
      if(docsRead[d.id])
        return '<div class="logEntry"><h3>'+esc(t(d.title))+"</h3><p>"+
          esc(d.pages.map(function(p){
            return maskSpeciesNames(t(maskSpeciesNames(p)));
          }).join("\n\n"))+"</p></div>";
      return '<div class="logEntry unread"><h3>？？？</h3><p>'+
        esc(tf("未読の書類があるらしい。\nヒント：{room} で読める。",
          {room:t(d.room)}))+"</p></div>";
    }).join("");
    h+="</div>";
  }else if(logTab==="dex"){
    h+='<div class="tabPanel"><div class="dexGrid">';
    var dexAbilities={};
    Object.keys(SPECIES).forEach(function(k){
      dexAbilities[SPECIES[k].name]=spAbilities(SPECIES[k])});
    Object.keys(BOSS_POWER).forEach(function(n){
      dexAbilities[n]=BOSS_POWER[n].abilities});
    dexAbilities["なれのはて"]=["nare","speed","calm"];
    h+=Object.keys(DEX).map(function(name){
      var d=DEX[name],owned=everOwned(name);
      var held=party.some(function(m){
        return m.species===name||m.baseSpecies===name});
      var defeated=!!defeatedSpecies[name],fused=!!fusedSpecies[name];
      var known=owned||defeated||fused;
      var abs=capAbilities(dexAbilities[name]||[]);
      var chips="";
      if(!known)chips='<span class="dexChip undiscovered">？ '+esc(t("未発見"))+"</span>";
      else{
        if(defeated)chips+='<span class="dexChip defeated">⚔ '+esc(t("倒した"))+"</span>";
        if(owned)chips+='<span class="dexChip owned">♥ '+esc(t("仲間にした"))+"</span>";
        if(fused)chips+='<span class="dexChip fused">⚗ '+esc(t("配合済み"))+"</span>";
        if(held)chips+='<span class="dexChip held">● '+esc(t("手持ち"))+"</span>";
      }
      return '<div class="dexCard'+(known?"":" unknown")+'">'+
        '<canvas class="dexIcon" width="96" height="72" data-dex="'+
          esc(name)+'"></canvas>'+
        '<div class="dexName">'+esc(known?dispName(name):"？？？")+"</div>"+
        '<div class="dexChips">'+chips+"</div>"+
        (known?
          '<div class="dexAbil">'+esc(abs.map(abShort).join(" "))+"</div>"+
          '<p class="dexDesc">'+esc(t(d.desc))+"</p>"+
          (owned?"":'<p class="dexDesc" style="color:#ffd9a0">'+
            esc(t("まだ仲間にしていない。"))+"</p>"):
          '<p class="dexDesc">'+esc(t("まだ出会っていない。"))+"</p>")+
        "</div>";
    }).join("");
    h+="</div></div>";
  }
  $("logList").innerHTML=h;
  document.querySelectorAll(".dexIcon").forEach(function(cv){
    var name=cv.getAttribute("data-dex");
    var traits=speciesTraitsByName(name);
    if(traits)drawPreview(cv,traits);
  });
}
$("logScreen").addEventListener("click",function(e){
  var tab=e.target.closest("[data-log-tab]");
  if(tab){
    var tb=tab.getAttribute("data-log-tab");
    logTab=logTab===tb?null:tb;renderLog();return;
  }
});
function openLog(fromState,fromScreen){
  clearInputs();
  logReturn={state:fromState,screen:fromScreen};
  if(fromScreen)$(fromScreen).classList.add("hidden");
  state="log";
  renderLog();
  $("logScreen").classList.remove("hidden");
  if(document.exitPointerLock)document.exitPointerLock();
}
function closeLog(){
  $("logScreen").classList.add("hidden");
  var r=logReturn||{state:"playing",screen:null};
  state=r.state;
  if(r.screen)$(r.screen).classList.remove("hidden");
  logReturn=null;
}
$("btnLog").addEventListener("click",function(){
  if(state==="playing"){initAudio();openLog("playing",null)}
});
$("btnTitleLog").addEventListener("click",function(){initAudio();openLog("title","titleScreen")});
$("btnPauseLog").addEventListener("click",function(){openLog("paused","pauseScreen")});
$("btnCloseLog").addEventListener("click",closeLog);
function readDoc(d){
  docsRead[d.id]=true;
  autosave();
  d.label.userData.setText(t("書類（読了）"),"","#9fb4a8");
  SFX.pickup();
  showStory(d.title,d.pages,function(){
    state="playing";
    if(d.slime)setTimeout(function(){partnerSay(d.slime,true)},700);
  });
}

/* ================= SETTINGS ================= */
var listeningAction=null,settingsReturn=null;
function applySettings(){
  applyFlickerSetting();
  scareLevel=SETTINGS.scare;
  if(typeof applyScareSettings==="function")applyScareSettings();
  document.querySelectorAll("#titleScreen .skillChoice button[data-level]").forEach(function(b){
    b.classList.toggle("on",+b.getAttribute("data-level")===SETTINGS.scare)});
  muted=SETTINGS.mute;
  $("btnMute").textContent=muted?"🔇":"🔊";
  if(master)master.gain.value=muted?0:0.9;
  if(bgmGain&&AC){
    bgmGain.gain.cancelScheduledValues(AC.currentTime);
    bgmGain.gain.setTargetAtTime(0.92*SETTINGS.bgmVol,AC.currentTime,0.15);
  }
  if(sfxGain)sfxGain.gain.value=SETTINGS.sfxVol;
  renderer.toneMappingExposure=1.08*SETTINGS.brightness;
  /* a quality change is the one place load-shedding resets and the
     light cap re-applies: the hitch lands in the settings screen,
     never while walking */
  if(applySettings._q!==SETTINGS.quality){
    var firstQ=applySettings._q===undefined;
    applySettings._q=SETTINGS.quality;
    if(!firstQ){dynScale=1;perfTier=0;shedStrikes=0;
      shedArmT=performance.now()+5000;
      if(typeof cullLightT!=="undefined")cullLightT=0;}
  }
  flash.castShadow=SETTINGS.quality!=="low"&&perfTier<2;
  var shSize=SETTINGS.quality==="high"?(isTouch?512:1024):
    SETTINGS.quality==="mid"?(isTouch?256:512):(isTouch?256:512);
  if(flash.shadow.mapSize.x!==shSize){
    flash.shadow.mapSize.set(shSize,shSize);
    if(flash.shadow.map){flash.shadow.map.dispose();flash.shadow.map=null}
  }
  var fpsChip=$("fpsChip");
  if(fpsChip)fpsChip.classList.toggle("hidden",!SETTINGS.showFps);
  applyViewport(true);
  document.documentElement.style.setProperty("--text-scale",SETTINGS.textScale);
  $("guide").style.display=SETTINGS.guide?"":"none";
  updateKeyHints();
}
function updateKeyHints(){
  var b=KEYBINDS;
  var controlsEl=$("controlsText");
  if(controlsEl)controlsEl.innerHTML=(isTouch?
    t("<b>配置</b>：ドックをタップで<b>1体ずつ</b>配置／回収、ボタンで<b>全員配置／全員回収</b>（どこからでも可）。長押しで詳細。<br><b>仲間化</b>：ポップアップで「仲間にする」／「見逃す」。設定で自動化もできる<br><b>スマホ</b>：スティック 移動 ／ 画面ドラッグ 視点 ／ ボタンでダッシュ・調べる・隠れる・懐中電灯。スティックとドックの位置は設定で変えられる"):
    tf("<b>配置</b>：ドックか {slot1}・{slot2}・{slot3} で<b>1体ずつ</b>配置／回収、{deploy} で<b>全員配置／全員回収</b>（どこからでも可）。長押しで詳細。<br><b>仲間化</b>：ポップアップで「仲間にする」（{recruit}）／「見逃す」（{decline}）。設定で自動化もできる<br><b>PC</b>：{move} 移動 ／ マウス 視点 ／ <b>{dash} ダッシュ</b> ／ {interact} 調べる・話す・読む ／ {hide} しゃがむ・隠れる ／ {flash} 懐中電灯",
      {deploy:keyLabel(b.deploy),slot1:keyLabel(b.slot1),
       slot2:keyLabel(b.slot2),slot3:keyLabel(b.slot3),
       recruit:keyLabel(b.recruit),decline:keyLabel(b.decline),
       move:keyLabel(b.up)+keyLabel(b.left)+keyLabel(b.down)+keyLabel(b.right),
       dash:keyLabel(b.dash),interact:keyLabel(b.interact),
       hide:keyLabel(b.hide),flash:keyLabel(b.flashlight)}))+
    "<br>"+esc(t("ドックの場所は設定の「操作」タブのレイアウト編集で変えられるよ。"));
  $("recruitKeyHint").textContent=tf("{key}キー",{key:keyLabel(b.recruit)});
  $("declineKeyHint").textContent=tf("{key}キー",{key:keyLabel(b.decline)});
  document.querySelectorAll(".handSlot .slotKey").forEach(function(el,i){
    el.textContent=keyLabel(b["slot"+(i+1)]);
  });
  if(state==="tutorial")renderTutorial();
}
function sliderRow(key,label,min,max,step,fmt,sub){
  var v=SETTINGS[key];
  return '<div class="setRow"><div class="setLabel">'+esc(label)+
    (sub?"<small>"+esc(sub)+"</small>":"")+'</div>'+
    '<input type="range" data-setting="'+key+'" min="'+min+'" max="'+max+
    '" step="'+step+'" value="'+v+'">'+
    '<span class="setVal" data-val="'+key+'">'+fmt(v)+"</span></div>";
}
function segRow(key,label,options,sub){
  var h='<div class="setRow"><div class="setLabel">'+esc(label)+
    (sub?"<small>"+esc(sub)+"</small>":"")+'</div><div class="segBtns">';
  options.forEach(function(o){
    h+='<button data-seg="'+key+'" data-value="'+o[0]+'" class="'+
      (String(SETTINGS[key])===String(o[0])?"on":"")+'">'+esc(o[1])+"</button>";
  });
  return h+"</div></div>";
}
function togRow(key,label,sub){
  return '<div class="setRow"><div class="setLabel">'+esc(label)+
    (sub?"<small>"+esc(sub)+"</small>":"")+'</div>'+
    '<button class="togBtn'+(SETTINGS[key]?" on":"")+'" data-tog="'+key+'">'+
    esc(t(SETTINGS[key]?"オン":"オフ"))+"</button></div>";
}
function pct(v){return Math.round(v*100)+"%"}
function pxFmt(v){return Math.round(v)+"px"}
function layoutPiecesHtml(full){
  var r=layoutRects(),v=r.v;
  function pc(x,total){return (x/total*100).toFixed(2)+"%"}
  function box(rc){return "left:"+pc(rc.x,v.w)+";top:"+pc(rc.y,v.h)+
    ";width:"+pc(rc.w,v.w)+";height:"+pc(rc.h,v.h)}
  function drag(kind){return full?' data-drag="'+kind+'"':""}
  function sel(kind){return full&&kind===layoutSelected?" pvSelected":""}
  function tag(label,kind){
    if(!full)return "";
    var sc=LAYOUT_SCALES[kind];
    return '<span class="pvTag">✥ '+esc(t(label))+
      (sc?" "+Math.round(SETTINGS[sc.key]*100)+"%":"")+"</span>";}
  return '<div class="pvTopBtns"+(full?" pvDrag":"")+sel("top")+"'+drag("top")+
      ' style="'+box(r.topBtns)+'">'+
      "<span>📖</span><span>🔦</span><span>🔊</span><span>⏸</span>"+
      tag("左上アイコン","top")+"</div>"+
    '<div class="pvObjective"+(full?" pvDrag":"")+sel("objective")+"'+drag("objective")+
      ' style="'+box(r.objective)+'">'+esc(t("目的"))+
      tag("目的表示","objective")+"</div>"+
    (isTouch&&SETTINGS.stickFloat?
      '<div class="pvZone" style="'+SETTINGS.stickSide+':0"></div>':"")+
    '<div class="pvPrompt" style="'+box(r.prompt)+'">'+
      esc(t("調べる"))+"</div>"+
    (isTouch?'<div class="pvButtons"+(full?" pvDrag":"")+sel("buttons")+"'+drag("buttons")+
      ' style="'+box(r.buttons)+'">'+
      "<span>"+esc(t("調べる"))+"</span>"+
      "<span>"+esc(t("ダッシュ"))+"</span>"+
      "<span>"+esc(t("隠れる"))+"</span>"+tag("右ボタン","buttons")+"</div>":"")+
    '<div class="pvStamina"+(full?" pvDrag":"")+sel("stamina")+"'+drag("stamina")+
      ' style="left:'+pc(r.stamina.x,v.w)+
      ";top:"+pc(r.stamina.y,v.h)+
      ";width:"+pc(r.stamina.w,v.w)+";height:"+pc(r.stamina.h,v.h)+'"><span>'+esc(t("スタミナ"))+
      "</span>"+tag("スタミナ","stamina")+"</div>"+
    '<div class="pvDock"+(full?" pvDrag":"")+sel("dock")+"'+drag("dock")+' style="left:'+pc(r.dock.x,v.w)+
      ";top:"+pc(r.dock.y,v.h)+
      ";width:"+pc(r.dock.w,v.w)+";height:"+pc(r.dock.h,v.h)+
      ";opacity:"+SETTINGS.dockOpacity+'"><i></i><i></i><i></i>'+
      '<span class="pvDeploy">'+esc(t("全員配置"))+"</span>"+
      tag("ドック","dock")+"</div>"+
    (isTouch?'<div class="pvStick pvDrag'+sel("stick")+(SETTINGS.stickSide==="right"?" pvStickR":"")+
      '"'+drag("stick")+' style="left:'+
      pc(r.stick.x,v.w)+
      ";top:"+pc(r.stick.y,v.h)+
      ";width:"+pc(r.stick.w,v.w)+";height:"+pc(r.stick.h,v.h)+
      ";opacity:"+SETTINGS.stickOpacity+'"><i></i>'+
      tag("スティック","stick")+"</div>":"");
}
function layoutPreviewHtml(){
  var v=viewSize();
  return '<div class="stickPreview" id="layoutPreview" role="button" '+
    'aria-label="'+esc(t("タップで大きく編集"))+
    '" style="aspect-ratio:'+v.w+" / "+v.h+";width:min(100%,340px,"+
    Math.round(168*v.w/v.h)+'px)">'+layoutPiecesHtml(false)+
    '<span class="pvOpenTag">'+esc(t("タップで大きく編集"))+"</span></div>";
}
function updateStickPreview(){
  var w=$("stickPreviewWrap");
  if(w)w.innerHTML=layoutPreviewHtml();
  bindLayoutPreview();
}
function syncLayoutSliders(){
  LAYOUT_KEYS.forEach(function(key){
    var inp=document.querySelector('[data-setting="'+key+'"]');
    if(inp)inp.value=SETTINGS[key];
    var val=document.querySelector('[data-val="'+key+'"]');
    if(val)val.textContent=/^(stick|dock|top|obj|btn|stam)[XY]$/.test(key)?
      Math.round(SETTINGS[key])+"px":pct(SETTINGS[key]);
  });
}
/* ---- fullscreen layout editor ----
   The stage keeps the real screen's aspect ratio and every piece
   is placed from layoutRects() — the same rects the live HUD
   uses — so what is dragged here lands in exactly the same
   place in play. Edits apply live; 保存して閉じる autosaves,
   保存せず閉じる restores the snapshot taken on open. */
var layoutDrag=null,layoutSnapshot=null,layoutSelected=null;
var layoutPointers={},layoutPinch=null,layoutSuppressDrag=false;
function renderLayoutEditor(){
  var stage=$("layoutStage");if(!stage)return;
  var v=viewSize();
  var barH=$("layoutEditBar").offsetHeight||64;
  stage.style.top=(barH+6)+"px";
  var availH=Math.max(200,window.innerHeight-barH-18);
  var w=Math.min(window.innerWidth-12,availH*v.w/v.h);
  stage.style.width=Math.round(w)+"px";
  stage.style.height=Math.round(w*v.h/v.w)+"px";
  stage.innerHTML=layoutPiecesHtml(true);
}
function openLayoutEditor(){
  layoutPointers={};layoutPinch=null;layoutDrag=null;
  layoutSuppressDrag=false;layoutSelected=null;
  layoutSnapshot={};
  LAYOUT_KEYS.forEach(function(k){layoutSnapshot[k]=SETTINGS[k]});
  $("layoutEditScreen").classList.add("open");
  renderLayoutEditor();
}
function closeLayoutEditor(save){
  if(!save&&layoutSnapshot){
    LAYOUT_KEYS.forEach(function(k){SETTINGS[k]=layoutSnapshot[k]});
    applyStickSettings();
  }
  layoutSnapshot=null;layoutDrag=null;layoutPointers={};
  layoutPinch=null;layoutSuppressDrag=false;layoutSelected=null;
  $("layoutEditScreen").classList.remove("open");
  updateStickPreview();syncLayoutSliders();
  if(save)autosave();
}
function bindLayoutPreview(){
  var prev=$("layoutPreview");
  if(!prev||prev.dataset.bound)return;
  prev.dataset.bound="1";
  prev.addEventListener("click",function(){initAudio();openLayoutEditor()});
}
function moveLayoutDrag(e){
  var stage=$("layoutStage");if(!stage||!layoutDrag)return;
  var rect=stage.getBoundingClientRect(),v=viewSize();
  var cx=(e.clientX-rect.left)/rect.width*v.w;
  var cy=(e.clientY-rect.top)/rect.height*v.h;
  var r=layoutRects(),kind=layoutDrag.kind;
  /* grab offset keeps the piece from jumping to centre on the
     finger; offsets are stored relative to each piece's anchor */
  var gx=layoutDrag.gx,gy=layoutDrag.gy;
  function setOff(rect,keyX,keyY){
    SETTINGS[keyX]+=cx-gx-(rect.x+rect.w/2);
    SETTINGS[keyY]+=cy-gy-(rect.y+rect.h/2);
  }
  if(kind==="stick"){
    SETTINGS.stickX=SETTINGS.stickSide==="left"?
      cx-gx-r.size/2-16:v.w-(cx-gx)-r.size/2-16;
    SETTINGS.stickY=v.h-(cy-gy)-r.size/2-r.stickBaseBottom;
    applyStickSettings("stick");
  }else if(kind==="dock"){
    SETTINGS.dockX=cx-gx-v.w/2;
    SETTINGS.dockY=v.h-(cy-gy)-r.dock.h/2-8;
    applyStickSettings("dock");
  }else if(kind==="top"){setOff(r.topBtns,"topX","topY");applyStickSettings()}
  else if(kind==="objective"){setOff(r.objective,"objX","objY");applyStickSettings()}
  else if(kind==="buttons"){setOff(r.buttons,"btnX","btnY");applyStickSettings()}
  else if(kind==="stamina"){setOff(r.stamina,"stamX","stamY");applyStickSettings()}
  if(!moveLayoutDrag._raf){
    moveLayoutDrag._raf=requestAnimationFrame(function(){
      moveLayoutDrag._raf=0;renderLayoutEditor()});
  }
}
(function bindLayoutEditor(){
  var stage=$("layoutStage");if(!stage)return;
  function scheduleRender(){
    if(!scheduleRender._raf){
      scheduleRender._raf=requestAnimationFrame(function(){
        scheduleRender._raf=0;renderLayoutEditor()});
    }
  }
  function pointerList(){
    return Object.keys(layoutPointers).map(function(k){
      return layoutPointers[k]});
  }
  function setPieceScale(kind,value){
    var sc=LAYOUT_SCALES[kind];if(!sc)return;
    SETTINGS[sc.key]=clamp(value,sc.min,sc.max);
    applyStickSettings(kind==="stick"?"stick":
      kind==="dock"?"dock":undefined);
    scheduleRender();
  }
  /* two fingers anywhere on the stage resize the selected piece
     (the one a finger is holding, or the last one touched);
     one finger drags. Entering a pinch cancels the drag, and
     the finger left over after a pinch never resumes dragging,
     so scaling can never turn into a jump. */
  function beginPinch(){
    var pts=pointerList();if(pts.length<2||!layoutSelected)return;
    var sc=LAYOUT_SCALES[layoutSelected];if(!sc)return;
    layoutDrag=null;layoutSuppressDrag=true;
    layoutPinch={kind:layoutSelected,
      startDist:Math.hypot(pts[0].x-pts[1].x,pts[0].y-pts[1].y),
      startScale:SETTINGS[sc.key]};
  }
  stage.addEventListener("pointerdown",function(e){
    e.preventDefault();initAudio();
    var el=e.target.closest?e.target.closest("[data-drag]"):null;
    var kind=el?el.getAttribute("data-drag"):null;
    layoutPointers[e.pointerId]={x:e.clientX,y:e.clientY,kind:kind};
    try{stage.setPointerCapture(e.pointerId)}catch(err){}
    var count=Object.keys(layoutPointers).length;
    if(count>2)return; /* extra fingers never steal the pinch */
    if(count===2){
      if(kind)layoutSelected=kind;
      beginPinch();scheduleRender();return;
    }
    if(!kind||layoutSuppressDrag)return;
    layoutSelected=kind;
    var rect=stage.getBoundingClientRect(),v=viewSize();
    var r=layoutRects();
    var piece={stick:r.stick,dock:r.dock,top:r.topBtns,
      objective:r.objective,buttons:r.buttons,stamina:r.stamina}[kind];
    layoutDrag={kind:kind,id:e.pointerId,
      gx:(e.clientX-rect.left)/rect.width*v.w-(piece.x+piece.w/2),
      gy:(e.clientY-rect.top)/rect.height*v.h-(piece.y+piece.h/2)};
    scheduleRender();
  });
  stage.addEventListener("pointermove",function(e){
    var p=layoutPointers[e.pointerId];
    if(p){p.x=e.clientX;p.y=e.clientY}
    if(layoutPinch){
      var pts=pointerList();if(pts.length<2)return;
      var dist=Math.hypot(pts[0].x-pts[1].x,pts[0].y-pts[1].y);
      /* +24px damping: fingers starting close together do not
         turn a small wobble into a huge resize */
      setPieceScale(layoutPinch.kind,
        layoutPinch.startScale*(dist+24)/(layoutPinch.startDist+24));
      return;
    }
    if(layoutDrag&&e.pointerId===layoutDrag.id)moveLayoutDrag(e);
  });
  function end(e){
    delete layoutPointers[e.pointerId];
    if(layoutDrag&&e.pointerId===layoutDrag.id)layoutDrag=null;
    var left=Object.keys(layoutPointers).length;
    if(layoutPinch&&left>=2)beginPinch(); /* rebase, no jump */
    else if(left<2)layoutPinch=null;
    if(!left)layoutSuppressDrag=false;
  }
  stage.addEventListener("pointerup",end);
  stage.addEventListener("gesturestart",function(e){e.preventDefault()});
  stage.addEventListener("pointercancel",end);
  /* PC: wheel over a piece resizes it the same way */
  stage.addEventListener("wheel",function(e){
    var el=e.target.closest?e.target.closest("[data-drag]"):null;
    var kind=el?el.getAttribute("data-drag"):layoutSelected;
    if(!kind||!LAYOUT_SCALES[kind])return;
    e.preventDefault();initAudio();
    layoutSelected=kind;
    var sc=LAYOUT_SCALES[kind];
    setPieceScale(kind,SETTINGS[sc.key]*Math.exp(-e.deltaY*0.0015));
  },{passive:false});
  $("btnLayoutSave").addEventListener("click",function(){
    initAudio();closeLayoutEditor(true)});
  $("btnLayoutCancel").addEventListener("click",function(){
    initAudio();closeLayoutEditor(false)});
  $("btnLayoutReset").addEventListener("click",function(){
    initAudio();
    LAYOUT_KEYS.forEach(function(k){SETTINGS[k]=DEFAULT_SETTINGS[k]});
    applyStickSettings();renderLayoutEditor();
  });
})();
var settingsTab="controls";
/* switching settings tabs (or reopening settings) starts the new
   tab at the top: the scroll containers keep their scrollTop across
   the innerHTML swap, so reset every element that can scroll in
   some layout (body in landscape/portrait, card/screen otherwise).
   Re-renders from toggles/sliders/language keep the position. */
function resetSettingsScroll(){
  ["settingsBody","settingsCard","settingsScreen"].forEach(function(id){
    var el=$(id);if(el){el.scrollTop=0;el.scrollLeft=0}
  });
}
function renderSettings(toTop){
  var tabs=[["controls","操作"],["screen","画面"],["sound","音量"],
    ["lang","言語"],["save","セーブ"]];
  var h='<div class="setTabs">'+tabs.map(function(tb){
    return '<button data-set-tab="'+tb[0]+'" class="'+
      (settingsTab===tb[0]?"on":"")+'">'+esc(t(tb[1]))+"</button>";
  }).join("")+"</div>";
  if(settingsTab==="controls"){
    h+='<div class="secTitle" style="margin-top:2px">'+
      esc(t("レイアウト編集"))+"</div>";
    h+='<p class="layoutGuide">'+esc(t(isTouch?
      "下のプレビューをタップすると全画面で大きく編集できるよ。1本指ドラッグで移動、2本指ピンチ（指を開く／閉じる）で大きさ調整。対象はスティック・ドック・左上アイコン・目的表示・右ボタン・スタミナだよ。":
      "下のプレビューをタップすると全画面で大きく編集できるよ。ドラッグで移動、ホイールで大きさ調整。対象はドック・左上アイコン・目的表示・スタミナだよ。"))+"</p>";
    h+='<div id="stickPreviewWrap">'+layoutPreviewHtml()+"</div>";
    if(isTouch){
      h+=segRow("stickSide",t("スティックの位置"),
        [["left",t("左")],["right",t("右")]],t("ボタンは反対側に移るよ"));
      h+=togRow("stickFloat",t("フローティング"),
        t("触れた場所にスティックが出る"));
      h+=sliderRow("stickX",t("スティック左右"),0,240,2,pxFmt);
      h+=sliderRow("stickY",t("スティック上下"),0,200,2,pxFmt);
      h+=sliderRow("stickSize",t("スティックの大きさ"),0.8,1.3,0.05,pct);
      h+=sliderRow("stickOpacity",t("スティックの不透明度"),0.35,1,0.05,pct);
      h+=sliderRow("stickDead",t("デッドゾーン"),0,0.3,0.01,pct,
        t("少し倒しただけでは動かない範囲"));
      h+=sliderRow("stickSens",t("スティック感度"),0.6,1.6,0.05,pct);
    }
    h+=sliderRow("dockX",t("ドック左右"),-320,320,2,pxFmt);
    h+=sliderRow("dockY",t("ドック上下"),0,220,2,pxFmt);
    h+=sliderRow("dockScale",t("ドックの大きさ"),0.78,1.15,0.01,pct);
    h+=sliderRow("dockOpacity",t("ドックの不透明度"),0.35,1,0.05,pct);
    h+=sliderRow("topScale",t("左上アイコンの大きさ"),0.7,1.4,0.05,pct);
    h+=sliderRow("objScale",t("目的表示の大きさ"),0.7,1.4,0.05,pct);
    if(isTouch)
      h+=sliderRow("btnScale",t("右ボタンの大きさ"),0.75,1.35,0.05,pct);
    h+=sliderRow("stamScale",t("スタミナの大きさ"),0.6,1.6,0.05,pct);
    h+='<button class="subBtn" data-act="resetLayout">'+
      esc(t("レイアウトを初期値に戻す"))+"</button>";
    h+=sliderRow("sensitivity",t("視点感度"),0.5,2,0.1,pct);
    h+=togRow("invertY",t("上下反転"));
    h+=segRow("scare",t("怖さ"),[[0,t("弱")],[1,t("普通")],[2,t("強")]]);
    h+=togRow("guide",t("方向ガイド表示"));
    h+=togRow("autoRecruit",t("仲間化を自動にする"),
      t("離れすぎた撃破は、どちらでも仲間にならない"));
    if(!isTouch){
      h+='<div class="secTitle">'+esc(t("キー割り当て（PC）"))+"</div>";
      h+='<p class="setNote">'+
        esc(t("項目を押して、割り当てたいキーを押す。"))+"</p>";
      KEY_ACTIONS.forEach(function(a){
        h+='<div class="setRow"><div class="setLabel">'+esc(t(a[1]))+'</div>'+
          '<button class="keyBtn'+(listeningAction===a[0]?" listening":"")+
          '" data-bind="'+a[0]+'">'+
          esc(listeningAction===a[0]?t("キーを押して…"):
            keyLabel(KEYBINDS[a[0]]))+"</button></div>";
      });
      h+='<div id="bindNote" style="min-height:1.6em;color:#ffd9a0;font-size:13px;margin-top:8px"></div>';
      h+='<button class="subBtn" data-act="resetKeys">'+
        esc(t("キー配置を初期設定に戻す"))+"</button>";
    }
  }else if(settingsTab==="screen"){
    h+=sliderRow("brightness",t("画面の明るさ"),0.7,1.4,0.05,pct);
    h+=sliderRow("flash",t("懐中電灯の強さ"),0.5,1.8,0.1,pct);
    h+=segRow("quality",t("画質"),[["low",t("軽い")],["mid",t("標準")],
      ["high",t("きれい")]]);
    h+=segRow("fpsCap",t("フレームレート上限"),
      [["60","60"],["90","90"],["120","120"],["max",t("端末上限")]]);
    if(SETTINGS.fpsCap!=="60")
      h+='<p class="setWarn">'+
        esc(t("高い上限は発熱と電池消費が増えるよ。"))+"</p>";
    h+='<p class="setNote">'+esc(t("現在のfps"))+
      '：<b id="setFpsNow">'+Math.round(currentFps)+"</b></p>";
    h+=togRow("showFps",t("fps表示"));
    h+=sliderRow("textScale",t("文字サイズ"),0.85,1.3,0.05,pct);
    h+=segRow("flicker",t("明滅の強さ"),
      [["off",t("なし")],["weak",t("弱")],["normal",t("普通")],["strong",t("強")]]);
    h+=togRow("reduceFx",t("画面の揺れ・強い光を弱める"));
  }else if(settingsTab==="sound"){
    h+=sliderRow("bgmVol",t("BGM音量"),0,1,0.05,pct);
    h+=sliderRow("sfxVol",t("効果音音量"),0,1,0.05,pct);
    h+=togRow("mute",t("ミュート"));
  }else if(settingsTab==="lang"){
    h+='<div class="langGrid" id="settingsLangGrid"></div>';
  }else if(settingsTab==="save"){
    h+='<p class="setNote">'+esc(t("言語・設定・進行は自動で保存されるよ。"))+"</p>";
    MODE_KEYS.forEach(function(k){
      var prog=progressForMode(k);
      if(prog&&modeUnlocked(k))
        h+='<p class="setNote">'+esc(modeLabel(k)+"　"+
          tf("続き：{obj}／仲間 {n} 体",
            {obj:t(STAGES[prog.stage].obj),n:prog.party.length}))+"</p>";
    });
    if(!saveAvailable)
      h+='<p class="setWarn">'+
        esc(t("この環境では保存できないみたい（プライベートモード等）。"))+"</p>";
    h+='<button class="subBtn dangerBtn" data-act="deleteSave">'+
      esc(t("セーブを削除してタイトルへ"))+"</button>";
  }
  h+='<button class="subBtn" data-act="resetAll">'+
    esc(t("すべての設定を初期設定に戻す"))+"</button>";
  $("settingsBody").innerHTML=h;
  var lg=$("settingsLangGrid");
  if(lg)buildLangGrid(lg,SETTINGS.lang);
  bindLayoutPreview();
  if(toTop){
    resetSettingsScroll();
    /* a leftover momentum scroll can re-apply after the swap;
       pin it to the top again on the next frame */
    requestAnimationFrame(resetSettingsScroll);
  }
}
function assignBind(action,code){
  var pair={interact:"recruit",recruit:"interact"};
  var other=null;
  Object.keys(KEYBINDS).forEach(function(k){
    if(k!==action&&KEYBINDS[k]===code&&pair[action]!==k)other=k;
  });
  var old=KEYBINDS[action];
  KEYBINDS[action]=code;
  if(other)KEYBINDS[other]=old;
  listeningAction=null;
  applySettings();renderSettings();autosave();
  var note=$("bindNote");
  if(note)note.textContent=other?
    tf("「{key}」は他の操作と入れ替えたよ。",{key:keyLabel(code)}):
    tf("「{key}」に割り当てたよ。",{key:keyLabel(code)});
}
function openSettings(fromState,fromScreen){
  clearInputs();
  settingsReturn={state:fromState,screen:fromScreen};
  if(fromScreen)$(fromScreen).classList.add("hidden");
  state="settings";listeningAction=null;
  $("settingsScreen").classList.remove("hidden");
  renderSettings(true);
  if(document.exitPointerLock)document.exitPointerLock();
}
function closeSettings(){
  listeningAction=null;
  $("deleteSaveScreen").classList.add("hidden");
  $("settingsScreen").classList.add("hidden");
  var r=settingsReturn||{state:"title",screen:"titleScreen"};
  state=r.state;
  if(r.screen)$(r.screen).classList.remove("hidden");
  settingsReturn=null;
}
/* save deletion: confirmation popup over the settings screen.
   Cancel (button, backdrop tap, or Escape) leaves every byte of
   the save untouched; confirming erases only the save key
   (settings/language/keybinds/layout are kept in their own key),
   ends any run in progress, and returns in place to the title
   (no language select, no continue, no dex, no unlocked modes,
   no clear marks) via resetToInitialState — no reload, so it
   also works where a sandboxed webview refuses navigation. */
function deleteSaveConfirmOpen(){
  return !$("deleteSaveScreen").classList.contains("hidden");
}
function openDeleteSaveConfirm(){
  $("deleteSaveError").classList.add("hidden");
  $("btnDeleteSaveConfirm").disabled=false;
  $("deleteSaveScreen").classList.remove("hidden");
  $("btnDeleteSaveCancel").focus();
}
function closeDeleteSaveConfirm(){
  $("deleteSaveScreen").classList.add("hidden");
  var btn=document.querySelector('[data-act="deleteSave"]');
  if(btn)btn.focus();
}
$("btnDeleteSaveCancel").addEventListener("click",closeDeleteSaveConfirm);
$("deleteSaveScreen").addEventListener("click",function(e){
  if(e.target===$("deleteSaveScreen"))closeDeleteSaveConfirm();
});
$("btnDeleteSaveConfirm").addEventListener("click",function(){
  this.disabled=true;
  if(deleteSaveData()){resetToInitialState();return}
  this.disabled=false;
  $("deleteSaveError").classList.remove("hidden");
});
$("btnTitleSettings").addEventListener("click",function(){initAudio();openSettings("title","titleScreen")});
$("btnPauseSettings").addEventListener("click",function(){openSettings("paused","pauseScreen")});
$("btnCloseSettings").addEventListener("click",closeSettings);
$("settingsBody").addEventListener("input",function(e){
  var inp=e.target.closest("[data-setting]");if(!inp)return;
  var key=inp.getAttribute("data-setting");
  SETTINGS[key]=parseFloat(inp.value);
  if(LAYOUT_KEYS.indexOf(key)>=0){
    applyStickSettings(key.indexOf("dock")===0?"dock":
      key.indexOf("stick")===0?"stick":undefined);
    updateStickPreview();bindLayoutPreview();syncLayoutSliders();
  }else applySettings();
  var val=document.querySelector('[data-val="'+key+'"]');
  if(val)val.textContent=/^(stick|dock|top|obj|btn|stam)[XY]$/.test(key)?
    pxFmt(SETTINGS[key]):pct(SETTINGS[key]);
  autosaveSoon();
});
$("settingsBody").addEventListener("click",function(e){
  var seg=e.target.closest("[data-seg]"),tog=e.target.closest("[data-tog]"),
      bind=e.target.closest("[data-bind]"),act=e.target.closest("[data-act]"),
      tab=e.target.closest("[data-set-tab]"),
      langBtn=e.target.closest("[data-lang]");
  initAudio();
  if(tab){settingsTab=tab.getAttribute("data-set-tab");
    listeningAction=null;renderSettings(true);return}
  if(langBtn){setLanguage(langBtn.getAttribute("data-lang"));return}
  if(seg){
    var k=seg.getAttribute("data-seg"),v=seg.getAttribute("data-value");
    SETTINGS[k]=k==="scare"?+v:v;
    if(LAYOUT_KEYS.indexOf(k)>=0)applyStickSettings("stick");
    else applySettings();
    renderSettings();autosave();
  }else if(tog){
    var tk=tog.getAttribute("data-tog");
    SETTINGS[tk]=!SETTINGS[tk];
    if(LAYOUT_KEYS.indexOf(tk)>=0)applyStickSettings("stick");
    else applySettings();
    renderSettings();autosave();
  }else if(bind){
    var a=bind.getAttribute("data-bind");
    listeningAction=listeningAction===a?null:a;
    renderSettings();
  }else if(act&&act.getAttribute("data-act")==="resetKeys"){
    KEYBINDS=Object.assign({},DEFAULT_BINDS);listeningAction=null;
    applySettings();renderSettings();autosave();
    var n=$("bindNote");if(n)n.textContent=t("キー配置を初期設定に戻したよ。");
  }else if(act&&act.getAttribute("data-act")==="resetLayout"){
    LAYOUT_KEYS.forEach(function(k){SETTINGS[k]=DEFAULT_SETTINGS[k]});
    applyStickSettings();renderSettings();autosave();
  }else if(act&&act.getAttribute("data-act")==="deleteSave"){
    openDeleteSaveConfirm();
  }else if(act&&act.getAttribute("data-act")==="resetAll"){
    var keepLang=SETTINGS.lang;
    SETTINGS=Object.assign({},DEFAULT_SETTINGS);
    SETTINGS.lang=keepLang;
    KEYBINDS=Object.assign({},DEFAULT_BINDS);listeningAction=null;
    applySettings();applyStickSettings();renderSettings();autosave();
  }
});

/* dock idle fade: bright only while operating. The monster detail
   panel opens on a dock long-press and then stays fully shown for
   as long as the player stands still — no auto-shrink, no timer.
   It closes when movement starts, on a dock tap, or via its ×
   button. It is click-through except for that close button, and
   sits clear above the dock, so deploy/recall, the stick and the
   interact button are never blocked by it. */
var dockPokeTimer=null;
function hideDetailPanel(){
  var detail=$("selectedDetail");
  if(detail)detail.classList.remove("show","mini");
  var abBar=$("abilityBar");if(abBar)abBar.classList.remove("hot");
}
function showDetailPanel(){
  var detail=$("selectedDetail"),body=$("selectedDetailBody");
  if(!detail||!body||!body.innerHTML)return;
  var abBar=$("abilityBar");if(abBar)abBar.classList.add("hot");
  detail.classList.remove("mini");
  detail.classList.add("show");
}
function detailPanelShown(){
  var detail=$("selectedDetail");
  return !!(detail&&detail.classList.contains("show"));
}
function pokeDock(showDetail){
  var bar=$("selectedBar");if(!bar)return;
  bar.classList.add("active");
  clearTimeout(dockPokeTimer);
  dockPokeTimer=setTimeout(function(){bar.classList.remove("active")},2600);
  if(showDetail)showDetailPanel();
}
$("btnCloseDetail").addEventListener("pointerdown",function(e){
  e.preventDefault();e.stopPropagation();hideDetailPanel();
});
/* objective expands briefly when it changes or a hint appears */
var objectiveTimer=null;
function pokeObjective(sec){
  var o=$("objective");if(!o)return;
  o.classList.add("big");
  clearTimeout(objectiveTimer);
  objectiveTimer=setTimeout(function(){o.classList.remove("big")},(sec||4.5)*1000);
}

/* ================= TUTORIAL (icon + one short sentence per screen) =================
   Detail lives in the log's how-to tab and in long-press details, opened
   on demand only. Touch and PC get their own one-liner where they differ. */
var TUTORIAL=[
 {title:"移動と視点",icon:"<svg viewBox=\"0 0 200 120\" focusable=\"false\"><circle cx=\"52\" cy=\"62\" r=\"34\" fill=\"rgba(255,255,255,.05)\" stroke=\"rgba(232,230,223,.55)\" stroke-width=\"3\"/><path d=\"M52 16v-8M52 116v-8M6 62h8M90 62h8\" stroke=\"#8fe3ae\" stroke-width=\"4\" stroke-linecap=\"round\"/><circle cx=\"62\" cy=\"52\" r=\"15\" fill=\"rgba(255,255,255,.28)\" stroke=\"rgba(255,255,255,.6)\" stroke-width=\"2\"/><rect x=\"118\" y=\"22\" width=\"68\" height=\"78\" rx=\"10\" fill=\"rgba(255,255,255,.05)\" stroke=\"rgba(232,230,223,.55)\" stroke-width=\"3\"/><path d=\"M132 61h40M140 47l-12 14 12 14M164 47l12 14-12 14\" fill=\"none\" stroke=\"#8fe3ae\" stroke-width=\"4\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/></svg>",
  touch:"左スティックで移動、画面ドラッグで視点。",
  pc:"{up}{left}{down}{right}で移動、マウスで視点。"},
 {title:"全員配置・全員回収",icon:"<svg viewBox=\"0 0 200 120\" focusable=\"false\"><path d=\"M38 34a30 30 0 0 1 46-16\" fill=\"none\" stroke=\"#8fe3ae\" stroke-width=\"4\" stroke-linecap=\"round\"/><path d=\"M88 6l-3 14-13-6z\" fill=\"#8fe3ae\"/><path d=\"M162 86a30 30 0 0 1-46 16\" fill=\"none\" stroke=\"#e8cf9a\" stroke-width=\"4\" stroke-linecap=\"round\"/><path d=\"M112 114l3-14 13 6z\" fill=\"#e8cf9a\"/><g transform=\"translate(52,78)\"><path d=\"M-27,15 C-31,2 -21,-6 -13,-8 C-9,-21 9,-21 13,-8 C21,-6 31,2 27,15 C13,20 -13,20 -27,15 Z\" fill=\"#35aef0\" stroke=\"rgba(205,242,255,.85)\" stroke-width=\"2\"/><circle cx=\"-8\" cy=\"2\" r=\"2.6\" fill=\"#12303f\"/><circle cx=\"8\" cy=\"2\" r=\"2.6\" fill=\"#12303f\"/></g><g transform=\"translate(100,66)\"><path d=\"M-27,15 C-31,2 -21,-6 -13,-8 C-9,-21 9,-21 13,-8 C21,-6 31,2 27,15 C13,20 -13,20 -27,15 Z\" fill=\"#35aef0\" stroke=\"rgba(205,242,255,.85)\" stroke-width=\"2\"/><circle cx=\"-8\" cy=\"2\" r=\"2.6\" fill=\"#12303f\"/><circle cx=\"8\" cy=\"2\" r=\"2.6\" fill=\"#12303f\"/></g><g transform=\"translate(148,78)\"><path d=\"M-27,15 C-31,2 -21,-6 -13,-8 C-9,-21 9,-21 13,-8 C21,-6 31,2 27,15 C13,20 -13,20 -27,15 Z\" fill=\"#35aef0\" stroke=\"rgba(205,242,255,.85)\" stroke-width=\"2\"/><circle cx=\"-8\" cy=\"2\" r=\"2.6\" fill=\"#12303f\"/><circle cx=\"8\" cy=\"2\" r=\"2.6\" fill=\"#12303f\"/></g></svg>",
  touch:"ドックをタップで<b>1体ずつ</b>配置／回収。ボタンで<b>全員</b>。",
  pc:"{slot1}{slot2}{slot3}かドックで<b>1体ずつ</b>。{deploy}で<b>全員</b>。"},
 {title:"安全地帯",icon:"<svg viewBox=\"0 0 200 120\" focusable=\"false\"><ellipse cx=\"86\" cy=\"66\" rx=\"66\" ry=\"42\" fill=\"rgba(64,200,130,.13)\" stroke=\"#8fe3ae\" stroke-width=\"4\"/><g transform=\"translate(86,70) scale(1.25)\"><path d=\"M-27,15 C-31,2 -21,-6 -13,-8 C-9,-21 9,-21 13,-8 C21,-6 31,2 27,15 C13,20 -13,20 -27,15 Z\" fill=\"#35aef0\" stroke=\"rgba(205,242,255,.85)\" stroke-width=\"2\"/><circle cx=\"-8\" cy=\"2\" r=\"2.6\" fill=\"#12303f\"/><circle cx=\"8\" cy=\"2\" r=\"2.6\" fill=\"#12303f\"/></g><path d=\"M172 26c-13 0-19 12-18 26l-6 44 11-9 6 11 7-11 6 11 7-11 10 9-6-44c1-14-5-26-17-26z\" fill=\"rgba(174,191,180,.75)\"/><circle cx=\"166\" cy=\"50\" r=\"3\" fill=\"#0a1112\"/><circle cx=\"179\" cy=\"50\" r=\"3\" fill=\"#0a1112\"/><path d=\"M150 18L196 104\" stroke=\"#d84a3a\" stroke-width=\"5\" stroke-linecap=\"round\"/></svg>",
  body:"緑の円の中は<b>安全地帯</b>。怨霊を迎撃してくれる。"},
 {title:"調べる",icon:"<svg viewBox=\"0 0 200 120\" focusable=\"false\"><rect x=\"42\" y=\"14\" width=\"72\" height=\"92\" rx=\"6\" fill=\"rgba(232,230,223,.1)\" stroke=\"rgba(232,230,223,.6)\" stroke-width=\"3\"/><path d=\"M56 38h44M56 56h44M56 74h28\" stroke=\"rgba(232,230,223,.55)\" stroke-width=\"5\" stroke-linecap=\"round\"/><circle cx=\"122\" cy=\"70\" r=\"27\" fill=\"rgba(143,227,174,.1)\" stroke=\"#8fe3ae\" stroke-width=\"5\"/><path d=\"M142 90l26 24\" stroke=\"#8fe3ae\" stroke-width=\"8\" stroke-linecap=\"round\"/></svg>",
  touch:"「調べる」ボタンか、表示タップで調べる。",
  pc:"{interact}キーか、表示クリックで調べる。"},
 {title:"目的は脱出",icon:"<svg viewBox=\"0 0 200 120\" focusable=\"false\"><rect x=\"118\" y=\"12\" width=\"58\" height=\"96\" rx=\"4\" fill=\"rgba(255,243,207,.16)\" stroke=\"#e8cf9a\" stroke-width=\"4\"/><circle cx=\"166\" cy=\"62\" r=\"4\" fill=\"#e8cf9a\"/><path d=\"M18 60h76M78 42l20 18-20 18\" fill=\"none\" stroke=\"#8fe3ae\" stroke-width=\"6\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/><g transform=\"translate(48,96)\"><path d=\"M-27,15 C-31,2 -21,-6 -13,-8 C-9,-21 9,-21 13,-8 C21,-6 31,2 27,15 C13,20 -13,20 -27,15 Z\" fill=\"#35aef0\" stroke=\"rgba(205,242,255,.85)\" stroke-width=\"2\"/><circle cx=\"-8\" cy=\"2\" r=\"2.6\" fill=\"#12303f\"/><circle cx=\"8\" cy=\"2\" r=\"2.6\" fill=\"#12303f\"/></g></svg>",
  body:"矢印をたどって、相棒スライムと脱出しよう。"}
];
var HOWTO=[
 {title:"移動と視点",
  touch:"左スティックで移動、画面ドラッグで視点。ダッシュボタンで速く走れる（スタミナ消費）。",
  pc:"{up}{left}{down}{right}で移動、マウスで視点。{dash}押しっぱなしでダッシュ（スタミナ消費）。"},
 {title:"全員配置・全員回収",
  body:"ドックをタップ（PCは{slot1}{slot2}{slot3}）で1体ずつ配置／回収。配置ボタン（PCは{deploy}）で全員配置／全員回収。回収はどこからでも可。ドック長押しで能力詳細。"},
 {title:"安全地帯と休憩中",
  body:"配置中は緑の円が安全地帯になり、入った怨霊を迎撃する。離れすぎると休憩中になって効果が止まる（近づけば復帰、回収はいつでも可）。"},
 {title:"調べる",
  touch:"「調べる」ボタンか、画面中央の表示タップで調べる・話す・読む。",
  pc:"{interact}キーか、画面中央の表示クリックで調べる・話す・読む。"},
 {title:"仲間と培養液の部屋",
  body:"倒した怨霊は確率で仲間になる（近くで見届けた時だけ）。手持ちは3体まで。入れ替えとキメラ合体は培養液の部屋で。相棒スライムの配合結果は「なれのはて」のみ。"},
 {title:"目的は脱出",
  body:"画面上の矢印をたどって出口へ。配置する場所が、生死を分ける。"}
];
var tutorialSeen=false,tutorialStep=0;
function showTutorial(){
  clearInputs();
  tutorialStep=0;state="tutorial";
  renderTutorial();
  $("tutorialScreen").classList.remove("hidden");
}
function fillKeys(s){
  return s.replace("{up}",keyLabel(KEYBINDS.up))
    .replace("{left}",keyLabel(KEYBINDS.left))
    .replace("{down}",keyLabel(KEYBINDS.down))
    .replace("{right}",keyLabel(KEYBINDS.right))
    .replace("{slot1}",keyLabel(KEYBINDS.slot1))
    .replace("{slot2}",keyLabel(KEYBINDS.slot2))
    .replace("{slot3}",keyLabel(KEYBINDS.slot3))
    .replace("{deploy}",keyLabel(KEYBINDS.deploy))
    .replace("{interact}",keyLabel(KEYBINDS.interact))
    .replace("{dash}",keyLabel(KEYBINDS.dash));
}
function renderTutorial(){
  var st=TUTORIAL[tutorialStep];
  $("tutorialStep").textContent=tf("チュートリアル　{a} / {b}",
    {a:tutorialStep+1,b:TUTORIAL.length});
  $("tutorialTitle").textContent=t(st.title);
  $("tutorialIcon").innerHTML=st.icon||"";
  $("tutorialBody").innerHTML=fillKeys(t(isTouch?(st.touch||st.body):(st.pc||st.body)));
  $("btnTutorialNext").textContent=
    t(tutorialStep>=TUTORIAL.length-1?"はじめる":"次へ →");
  $("btnTutorialBack").disabled=tutorialStep<=0;
  var dots="";
  for(var i=0;i<TUTORIAL.length;i++)
    dots+='<span class="'+(i===tutorialStep?"on":"")+'"></span>';
  $("tutorialDots").innerHTML=dots;
}
function closeTutorial(){
  tutorialSeen=true;
  autosave();
  $("tutorialScreen").classList.add("hidden");
  state="playing";
  $("btnDeploy").classList.add("tutorialPulse");
  pokeDock();
  toast(isTouch?t("ドックをタップして配置してみて。"):
    tf("{key}キーで全員配置してみて。",{key:keyLabel(KEYBINDS.deploy)}),3.5);
}
$("btnTutorialNext").addEventListener("click",function(){
  initAudio();SFX.pickup();
  if(tutorialStep>=TUTORIAL.length-1)closeTutorial();
  else{tutorialStep++;renderTutorial()}
});
$("btnTutorialBack").addEventListener("click",function(){
  if(tutorialStep<=0)return;
  initAudio();SFX.pickup();tutorialStep--;renderTutorial();
});
$("btnTutorialSkip").addEventListener("click",function(){
  initAudio();closeTutorial();
});

/* ================= HORROR PRESENCE EVENTS ================= */
var scareLevel=1;
var SCARE=[
 {foeSpeed:0.9,sight:0.8,eventMul:1.7,heart:0.6,fog:0.03,flashAngle:0.7},
 {foeSpeed:1.0,sight:1.0,eventMul:1.0,heart:1.0,fog:0.037,flashAngle:0.62},
 {foeSpeed:1.08,sight:1.18,eventMul:0.55,heart:1.35,fog:0.045,flashAngle:0.54}
];
function applyScareSettings(){
  var s=SCARE[scareLevel];
  scene.fog.density=s.fog;flash.angle=s.flashAngle;
}
document.querySelectorAll("#titleScreen .skillChoice button[data-level]").forEach(function(btn){
  btn.addEventListener("click",function(){
    scareLevel=+btn.getAttribute("data-level");SETTINGS.scare=scareLevel;
    document.querySelectorAll("#titleScreen .skillChoice button[data-level]").forEach(function(b){
      b.classList.toggle("on",b===btn)});
    applyScareSettings();
  });
});
function makeFigure(){
  var g=new THREE.Group();
  var mat=std(0x0a0c0d,1);
  var body=new THREE.Mesh(new THREE.CylinderGeometry(0.2,0.44,1.75,18),mat);
  body.position.y=0.9;g.add(body);
  var head=new THREE.Mesh(new THREE.SphereGeometry(0.17,20,16),std(0xbfb8a6,0.75));
  head.position.y=1.98;head.scale.y=1.2;g.add(head);
  for(var i=-2;i<=2;i++){
    var strand=new THREE.Mesh(new THREE.CapsuleGeometry(0.04,0.6,6,10),MAT.hair);
    strand.position.set(i*0.06,1.62,0.15);strand.scale.z=0.55;g.add(strand);
  }
  g.visible=false;g.userData.noCull=true;scene.add(g);return g;
}
var watcher=makeFigure(),watcherState={active:false,lookT:0,next:18};
var crosser=makeFigure(),crosserState={active:false,t:0,from:null,to:null,next:26};
var dollHead=null,dollTurned=false;
(function buildDoll(){
  var g=new THREE.Group();g.position.set(-9.8,0.92,-11.4);g.rotation.y=0.4;scene.add(g);
  part(g,new THREE.ConeGeometry(0.17,0.42,18),std(0x8a4a52,0.9),0,0.21,0);
  dollHead=part(g,new THREE.SphereGeometry(0.13,22,18),std(0xe4dcc8,0.5),0,0.56,0);
  [-0.05,0.05].forEach(function(dx)
    {part(g,new THREE.SphereGeometry(0.02,10,8),MAT.black,dx,0.58,0.12)});
  part(g,new THREE.SphereGeometry(0.14,22,14,0,Math.PI*2,0,Math.PI*0.55),MAT.hair,0,0.6,0);
})();
var mirrorFigure=null;
(function buildMirror(){
  box(21.82,1.7,-6,0.08,1.7,1.0,MAT.darkMetal,{});
  var glass=new THREE.Mesh(new THREE.PlaneGeometry(0.86,1.54),
    std(0x8fa8a4,0.08,0.9,{transparent:true,opacity:0.5}));
  glass.position.set(21.77,1.7,-6);glass.rotation.y=-Math.PI/2;scene.add(glass);
  mirrorFigure=makeFigure();
  mirrorFigure.position.set(21.55,0,-6);mirrorFigure.rotation.y=-Math.PI/2;
  mirrorFigure.scale.setScalar(0.92);
})();
var blanketLump=new THREE.Mesh(new THREE.SphereGeometry(0.42,24,18),MAT.blanket2);
blanketLump.position.set(3,1.08,-9.2);blanketLump.scale.set(0.85,0.42,2.1);
blanketLump.castShadow=true;scene.add(blanketLump);
var lumpState={t:0,active:false,done:false,wcT:undefined};
var ambStopT=30;
function paBroadcast(){
  tone(880,0.35,"sine",0.05);tone(660,0.5,"sine",0.05,null,0.4);
  for(var i=0;i<7;i++)
    tone(180+Math.random()*160,0.16,"sawtooth",0.016,120,i*0.19+1.0);
  noiseHit(0.25,2400,0.03,"highpass",2.35);
}
/* ---- side-room beats on the sub-objective route: short, scripted,
   never locking control; the slime reacts to each room ---- */
/* ---- lights-out event: the screen goes almost pitch black (that is
   the scare), only the short caption stays readable. Fades are smooth
   in and out — never a strobe — and updateBlackout runs every frame in
   every state and area, so the lights always come back on schedule
   even if the player walks back to the ward, opens a menu, reads a
   story page, gets a recruit popup, or a boss fight starts mid-event.
   (Previously the countdown only ran on floors 2+ while playing, so
   leaving the area or changing state froze it dark.) */
function blackoutK(){return (typeof blackout!=="undefined"&&blackout)?blackout.k||0:0}
function startBlackout(dur){
  if(typeof blackout==="undefined"||blackout.t>0)return false;
  if(SETTINGS.flicker==="off")return false; /* 明滅なし: no lights-out */
  dur=+dur;
  if(!isFinite(dur))dur=2;
  dur=clamp(dur,1.5,3.2);
  blackout.dur=dur;blackout.t=dur;blackout.k=0;
  noiseHit(0.14,2600,0.06,"highpass");SFX.clunk();
  duckBGM(dur+0.25,1.1);
  if(AC)blackoutUntil=AC.currentTime+dur+0.5;
  if(elapsed-blackoutCaptionAt>12){
    blackoutCaptionAt=elapsed;
    var cap=$("blackoutCaption");
    if(cap){
      cap.textContent=t("明かりが消えて真っ暗になった。");
      cap.classList.add("show");
      clearTimeout(blackoutCaptionTimer);
      blackoutCaptionTimer=setTimeout(function(){
        cap.classList.remove("show")},1900);
    }
  }
  return true;
}
function endBlackout(){
  blackout.t=0;blackout.dur=0;blackout.k=0;
  var bo=$("blackout");if(bo)bo.style.opacity="0";
  if(typeof horrorEv!=="undefined")
    horrorEv.blackNext=rand(45,105)*SCARE[scareLevel].eventMul;
}
function clearBlackout(){
  if(typeof blackout==="undefined"||!blackout)return;
  blackout.t=0;blackout.dur=0;blackout.k=0;
  var bo=$("blackout");if(bo)bo.style.opacity="0";
  var cap=$("blackoutCaption");
  if(cap)cap.classList.remove("show");
  clearTimeout(blackoutCaptionTimer);
}
function updateBlackout(dt){
  if(typeof blackout==="undefined"||!blackout||blackout.t<=0)return;
  if(!isFinite(blackout.t)||!isFinite(blackout.dur)){endBlackout();return}
  /* flicker switched off mid-event: go straight to the smooth restore */
  if(SETTINGS.flicker==="off"&&blackout.t>0.7)blackout.t=0.7;
  blackout.t-=dt;
  if(blackout.t<=0){
    endBlackout();
    noiseHit(0.1,2800,0.04,"highpass");
    return;
  }
  var fadeIn=0.45,fadeOut=0.7;
  var k=clamp(Math.min((blackout.dur-blackout.t)/fadeIn,
    blackout.t/fadeOut),0,1);
  k=k*k*(3-2*k); /* smoothstep: no sudden step either way */
  blackout.k=k;
  var bo=$("blackout");
  if(bo)bo.style.opacity=String(0.97*k);
}
function showShadowAt(x,z,sec){
  if(SETTINGS.scare===0)return;
  shadowFig.position.set(x,0,z);
  shadowFig.rotation.y=Math.atan2(player.x-x,player.z-z);
  shadowFig.visible=true;
  setTimeout(function(){shadowFig.visible=false},(sec||1.6)*1000);
}
function altarBeat(lines){
  var canFuse=typeof handMons==="function"&&handMons().length>=2;
  toast(canFuse?
    "培養槽だ。ボス前に合体しておくと、迎撃も安全地帯も強くなる。":
    "培養槽だ。仲間が2体そろったら、ここで合体できる。",4.2);
  setTimeout(function(){partnerSay(lines,true)},1500);
}
function runSubEvent(ev){
  if(ev==="doll"){
    SFX.creak();
    if(dollHead){dollTurned=true;dollHead.rotation.y=2.6}
    toast("病室A。ベッドの上の人形が、こちらを向いている。",3.4);
    setTimeout(function(){partnerSay(
      ["あの人形、さっきと向きが違う……","ぼく、目を合わせないようにするね。"],true)},1500);
  }else if(ev==="pharmacy"){
    metalTick(0.03);
    setTimeout(function(){metalTick(0.024)},260);
    setTimeout(function(){metalTick(0.018)},540);
    showShadowAt(14.6,11.6,1.5);
    toast("薬品庫。棚の瓶が、ひとつずつ震えている。",3.4);
    setTimeout(function(){partnerSay(
      ["瓶の音、誰も触ってないのに……","薬の匂い、つんとするね。"],true)},1500);
  }else if(ev==="altar1"){
    altarBeat(["合体したら、院長の咆哮にも負けないよ。","ぷるん。準備はいい？"]);
  }else if(ev==="surg2"){
    ecgBlip(true);
    monitorMats.forEach(function(mm){mm.wasFlat=mm.flat;mm.flat=true});
    horrorEv.active={kind:"flatline",t:0,dur:3.2,data:null};
    flickerT=1.6;
    toast("手術室2。モニターの波形が、まっすぐになった。",3.4);
    setTimeout(function(){partnerSay(
      ["音、止まっちゃった……","ここ、誰かいたんだね。"],true)},1500);
  }else if(ev==="altar2"){
    altarBeat(["執刀医の呪い、合体した子の円なら耐えられるかも。","滅菌室、あったかいね。"]);
  }else if(ev==="anesthesia"){
    noiseHit(0.7,5200,0.035,"highpass");
    showShadowAt(50.2,-11.2,1.5);
    setTimeout(function(){whisperVoice()},700);
    toast("麻酔室。マスクから、かすかに息の音がする。",3.4);
    setTimeout(function(){partnerSay(
      ["ねむくなっちゃだめだよ。","息の音、ぼくじゃないよ……？"],true)},1500);
  }else if(ev==="archive"){
    noiseHit(0.35,900,0.05,"bandpass");
    horrorEv.eyesT=4.5;
    toast("資料室。棚の奥で、紙が一枚、落ちた。",3.4);
    setTimeout(function(){partnerSay(
      ["肖像画の目、動いてない……？","本の匂い。院長さんの部屋だね。"],true)},1500);
  }else if(ev==="altar3"){
    altarBeat(["総長は咆哮と呪いの両方。合体して備えよう。","秘書室、静かだね。"]);
  }else if(ev==="altar4"){
    SFX.creak();
    altarBeat(["納棺師の前だよ。合体できるのは、今のうち。","培養液の光、ほっとするね。"]);
  }else if(ev==="fridge"){
    var doors=fridgeDoors.filter(function(fd){return fd.open<0.05});
    if(doors.length){
      var d=doors[(Math.random()*doors.length)|0];
      d.target=0.42;d.timer=3.2;
    }
    horrorEv.mistBoost=1;
    SFX.creak();
    setTimeout(function(){SFX.clunk()},900);
    toast("冷蔵庫の扉が、ひとつ開いている。冷たい霧が流れ出た。",3.6);
    setTimeout(function(){partnerSay(
      ["さむい……中、見ないでおこう。","霧の中、誰か立ってない？"],true)},1600);
  }
}
function deployedName(){
  var d=party.filter(function(m){return m.deployed})[0];
  return d?d.name:null;
}
/* peripheral shadow: a still figure at the edge of vision, gone when faced */
var shadowFig=(function(){
  var g=new THREE.Group();
  var m=new THREE.MeshBasicMaterial({color:0x02030a,transparent:true,opacity:0.88,fog:false});
  var body=new THREE.Mesh(new THREE.CapsuleGeometry(0.3,1.05,4,10),m);
  body.position.y=0.95;g.add(body);
  var head=new THREE.Mesh(new THREE.SphereGeometry(0.21,12,10),m);
  head.position.y=1.78;g.add(head);
  g.visible=false;scene.add(g);return g;
})();
var horrorEv={next:16,blackNext:rand(30,65),active:null,shadowT:0,mistBoost:0,eyesT:0};
var blackout={t:0,dur:0,k:0},blackoutCaptionAt=-99,blackoutCaptionTimer=null;
function duckBGM(dur,restore){
  if(!AC||!bgmGain)return;var now=AC.currentTime;
  dur=+dur;if(!isFinite(dur)||dur<0.2)dur=0.2;
  restore=+restore;if(!isFinite(restore)||restore<0.1)restore=1.6;
  bgmGain.gain.cancelScheduledValues(now);
  bgmGain.gain.setValueAtTime(Math.max(0.0001,bgmGain.gain.value),now);
  bgmGain.gain.linearRampToValueAtTime(0.0001,now+0.12);
  bgmGain.gain.setValueAtTime(0.0001,now+dur);
  bgmGain.gain.linearRampToValueAtTime(0.92*SETTINGS.bgmVol,now+dur+(restore||1.6));
}
function nearestOf(list,maxD){
  var best=null,bd=maxD||99;
  list.forEach(function(it){
    var d=Math.hypot(player.x-it.x,player.z-it.z);
    if(d<bd){bd=d;best=it}});
  return best;
}
function startHorrorEvent(fl,mul){
  var common=["shadow","footsteps","silence"];
  var pool=fl===2?common.concat(["surgOff","lumpRise","flatline","trayRattle","surgOff"])
    :fl===3?common.concat(["drawer","bookFall","warmDip","clockChime","eyes"])
    :common.concat(["fridgeSlow","stretcherMove","fogDense","cry","silence","fridgeSlow"]);
  if(scareLevel===0)pool=pool.filter(function(k){return k!=="shadow"});
  var kind=pool[(Math.random()*pool.length)|0];
  var ev={kind:kind,t:0,dur:2.5,data:null};
  if(kind==="shadow"){
    var side=Math.random()<0.5?-1:1;
    var fx=-Math.sin(player.yaw),fz=-Math.cos(player.yaw);
    var rx=Math.cos(player.yaw),rz=-Math.sin(player.yaw);
    var px=player.x+fx*5.5+rx*side*3.4, pz=player.z+fz*5.5+rz*side*3.4;
    var pp={x:px,z:pz};collideCircle(pp,0.4,wallBlockers);
    if(Math.hypot(pp.x-px,pp.z-pz)>0.05)return;
    shadowFig.position.set(px,0,pz);
    shadowFig.rotation.y=Math.atan2(player.x-px,player.z-pz);
    shadowFig.visible=true;ev.dur=rand(0.8,1.4);
  }else if(kind==="footsteps"){
    ev.dur=2.2;
    for(var i=0;i<4;i++)
      setTimeout(function(){if(state==="playing")noiseHit(0.1,300,0.075,"lowpass")},i*420);
    setTimeout(function(){if(state==="playing")SFX.creak()},1750);
  }else if(kind==="silence"){
    ev.dur=rand(1.8,3.2);duckBGM(ev.dur,2.2);
  }else if(kind==="surgOff"){
    ev.dur=rand(1.1,2.0);noiseHit(0.15,2400,0.05,"highpass");SFX.clunk();
  }else if(kind==="lumpRise"){
    ev.data=nearestOf(surgLumps,14);if(!ev.data)return;ev.dur=3.4;
  }else if(kind==="flatline"){
    ev.dur=rand(2.4,3.6);ecgBlip(true);
    monitorMats.forEach(function(mm){mm.wasFlat=mm.flat;mm.flat=true});
  }else if(kind==="trayRattle"){
    ev.data=nearestOf(instrTrays,12);if(!ev.data)return;ev.dur=1.4;
    metalTick(0.02);setTimeout(function(){metalTick(0.016)},220);
    setTimeout(function(){metalTick(0.012)},480);
  }else if(kind==="drawer"){
    if(!officeDrawer)return;ev.dur=3.6;SFX.creak();
  }else if(kind==="bookFall"){
    if(!fallBook||fallBook.position.y<0.5)return;ev.dur=1.1;
  }else if(kind==="warmDip"){
    ev.dur=rand(1.2,2.2);noiseHit(0.12,3000,0.03,"highpass");
  }else if(kind==="clockChime"){
    ev.dur=3;distantBell();
    for(var j=0;j<3;j++)setTimeout(function(){clockTick(0.045)},j*500);
  }else if(kind==="eyes"){
    ev.dur=4.5;horrorEv.eyesT=4.5;
  }else if(kind==="fridgeSlow"){
    var doors=fridgeDoors.filter(function(fd){return fd.open<0.05});
    if(!doors.length)return;
    ev.data=doors[(Math.random()*doors.length)|0];
    ev.data.target=0.3;ev.dur=rand(3,4.5);SFX.creak();
  }else if(kind==="stretcherMove"){
    ev.data=nearestOf(stretchers.filter(function(st){return st.sheeted}),13);
    if(!ev.data)return;ev.dur=3.2;
    ev.data.fromX=ev.data.g.position.x;ev.data.fromZ=ev.data.g.position.z;
    ev.data.fromRy=ev.data.g.rotation.y;
    ev.data.dirX=rand(-0.7,0.7);ev.data.dirZ=rand(-0.7,0.7);
  }else if(kind==="fogDense"){
    ev.dur=6;horrorEv.mistBoost=1;
  }else if(kind==="cry"){
    ev.dur=3;if(Math.random()<0.5)farCry();else whisperVoice();
  }
  horrorEv.active=ev;
}
function updateFloorHorror(dt,t,mul){
  var fl=currentFloor();
  /* portrait eyes quietly follow the player in the office */
  if(fl===3){
    var eyeK=horrorEv.eyesT>0?2.4:1;
    if(horrorEv.eyesT>0)horrorEv.eyesT-=dt;
    portraits.forEach(function(pt){
      var target=clamp((player.x-pt.x)*0.0035,-0.04,0.04)*eyeK;
      pt.tex.offset.x+=(target-pt.tex.offset.x)*Math.min(1,dt*1.6);
    });
  }
  /* warm office lights breathe / dip */
  var ev=horrorEv.active;
  warmLights.forEach(function(wl){
    var k=1-blackoutK();
    if(ev&&ev.kind==="warmDip"){
      var wk=clamp(Math.min(ev.t/0.5,(ev.dur-ev.t)/0.7),0,1);
      k=1-(0.35+0.45*flickerAmp())*wk;
    }
    else k=0.92+0.08*Math.sin(t*2.1+wl.seed);
    wl.light.intensity=wl.base*k;
    if(wl.mat)wl.mat.emissiveIntensity=0.85*k;
  });
  if(horrorEv.mistBoost>0)horrorEv.mistBoost=Math.max(0,horrorEv.mistBoost-dt/6);
  if(fl<2||state!=="playing")return;
  var bossIntro=(typeof boss!=="undefined"&&boss.active&&boss.intro);
  /* sudden blackout: pitch black, sound cuts, caption only.
     Starting is gated here (floors 2+, not during a boss intro);
     the countdown itself runs in updateBlackout every frame, so
     leaving the area or changing state can never freeze it dark. */
  horrorEv.blackNext-=dt;
  if(blackout.t<=0&&horrorEv.blackNext<=0&&!bossIntro){
    var boDur=rand(1.7,2.5)*(scareLevel===0?0.7:scareLevel===2?1.15:1)*
      (0.85+0.35*flickerAmp())*(fxReduced()?0.8:1);
    if(!startBlackout(boDur))horrorEv.blackNext=rand(20,40)*mul;
  }
  /* ambient floor events */
  horrorEv.next-=dt;
  if(!ev&&horrorEv.next<=0&&blackout.t<=0&&!bossIntro){
    startHorrorEvent(fl,mul);
    horrorEv.next=rand(9,20)*mul;
    ev=horrorEv.active;
  }
  if(ev){
    ev.t+=dt;
    var k=ev.t/ev.dur;
    if(ev.kind==="shadow"){
      var dx=shadowFig.position.x-player.x,dz=shadowFig.position.z-player.z;
      var dd=Math.hypot(dx,dz)||1;
      var dot=(dx*-Math.sin(player.yaw)+dz*-Math.cos(player.yaw))/dd;
      if(dot>0.86||k>=1){shadowFig.visible=false;horrorEv.active=null}
    }else if(ev.kind==="lumpRise"&&ev.data){
      var rise=Math.sin(Math.min(1,k)*Math.PI);
      ev.data.mesh.scale.z=0.62+rise*0.55;
      ev.data.mesh.position.y=1.12+rise*0.13;
      if(k>=1){ev.data.mesh.scale.z=0.62;ev.data.mesh.position.y=1.12;horrorEv.active=null}
    }else if(ev.kind==="trayRattle"&&ev.data){
      ev.data.mesh.position.y=1.12+Math.random()*0.02*(1-k);
      ev.data.mesh.rotation.y=(Math.random()-0.5)*0.06*(1-k);
      if(k>=1){ev.data.mesh.position.y=1.12;ev.data.mesh.rotation.y=0;horrorEv.active=null}
    }else if(ev.kind==="drawer"&&officeDrawer){
      var dk=k<0.4?k/0.4:k<0.75?1:1-(k-0.75)/0.25;
      officeDrawer.position.x=-0.32-dk*0.42;
      if(k>=1){officeDrawer.position.x=-0.32;horrorEv.active=null}
    }else if(ev.kind==="bookFall"&&fallBook){
      fallBook.position.y=Math.max(0.14,1.66-4.5*ev.t*ev.t);
      fallBook.rotation.x=Math.min(1.45,ev.t*3.2);
      if(fallBook.position.y<=0.14&&!ev.thud){ev.thud=true;farThud();metalTick(0.008)}
      if(k>=1)horrorEv.active=null;
    }else if(ev.kind==="fridgeSlow"&&ev.data){
      if(k>0.72&&ev.data.target!==0){
        ev.data.target=0;SFX.clunk();
        noiseHit(0.3,700,0.09,"bandpass");
      }
      if(k>=1)horrorEv.active=null;
    }else if(ev.kind==="stretcherMove"&&ev.data){
      var sk=Math.min(1,k*1.15),ease=sk*sk*(3-2*sk);
      ev.data.g.position.x=ev.data.fromX+ev.data.dirX*ease;
      ev.data.g.position.z=ev.data.fromZ+ev.data.dirZ*ease;
      ev.data.g.rotation.y=ev.data.fromRy+ease*0.24;
      if(Math.random()<dt*1.6)SFX.creak();
      if(k>=1){ev.data.x=ev.data.g.position.x;ev.data.z=ev.data.g.position.z;
        horrorEv.active=null}
    }else if(k>=1){
      if(ev.kind==="flatline")
        monitorMats.forEach(function(mm){mm.flat=!!mm.wasFlat});
      horrorEv.active=null;
    }
  }
  /* fallen book quietly returns to the shelf once the player is far away */
  if(fallBook&&fallBook.position.y<0.5&&
     Math.hypot(player.x-65,player.z-9.3)>11){
    fallBook.position.y=1.66;fallBook.rotation.x=0;
  }
}
function updateHorror(dt,t){
  var mul=SCARE[scareLevel].eventMul;
  watcherState.next-=dt;
  if(!watcherState.active&&watcherState.next<=0&&state==="playing"){
    var spots=[[-19,0],[19,0],[-2,0],[8,0],[-17,-1.8],[15,1.8]];
    var sp=spots[(Math.random()*spots.length)|0];
    var d=Math.hypot(player.x-sp[0],player.z-sp[1]);
    if(d>11&&losClear(player.x,player.z,sp[0],sp[1])){
      watcher.position.set(sp[0],0,sp[1]);
      watcher.rotation.y=Math.atan2(player.x-sp[0],player.z-sp[1]);
      watcher.visible=true;watcherState.active=true;watcherState.lookT=0;
      var dn=deployedName();
      if(dn)toast(tf("{name} が、廊下の奥をじっと見つめている……",{name:dispName(dn)}),2.8);
    }else watcherState.next=4;
  }
  if(watcherState.active){
    var dx=watcher.position.x-player.x,dz=watcher.position.z-player.z;
    var dist=Math.hypot(dx,dz);
    var fx=-Math.sin(player.yaw),fz=-Math.cos(player.yaw);
    var dot=(dx*fx+dz*fz)/(dist||1);
    if(dot>0.93&&dist<20)watcherState.lookT+=dt;else watcherState.lookT=0;
    watcher.rotation.y=Math.atan2(player.x-watcher.position.x,player.z-watcher.position.z);
    if(watcherState.lookT>0.55||dist<6.5){
      watcher.visible=false;watcherState.active=false;
      watcherState.next=(16+Math.random()*20)*mul;
      noiseHit(0.4,1800,0.025,"highpass");
      if(dist<9)toast("……今、誰かいた気がした。",2.4);
    }
  }
  crosserState.next-=dt;
  if(!crosserState.active&&crosserState.next<=0&&state==="playing"&&Math.abs(player.z)<2.6){
    var aheadX=player.x+(-Math.sin(player.yaw))*9;
    if(aheadX>-20&&aheadX<20){
      crosserState.from={x:aheadX,z:-2.4};crosserState.to={x:aheadX,z:2.4};
      if(Math.random()<0.5){var tmp=crosserState.from;crosserState.from=crosserState.to;crosserState.to=tmp}
      crosserState.active=true;crosserState.t=0;crosser.visible=true;
      SFX.creak();
    }else crosserState.next=5;
  }
  if(crosserState.active){
    crosserState.t+=dt/1.15;
    var ct=Math.min(1,crosserState.t);
    crosser.position.set(
      crosserState.from.x+(crosserState.to.x-crosserState.from.x)*ct,0,
      crosserState.from.z+(crosserState.to.z-crosserState.from.z)*ct);
    crosser.rotation.y=Math.atan2(crosserState.to.x-crosserState.from.x,
      crosserState.to.z-crosserState.from.z);
    if(ct>=1){crosser.visible=false;crosserState.active=false;
      crosserState.next=(24+Math.random()*26)*mul}
  }
  if(dollHead&&!dollTurned){
    var dd=Math.hypot(player.x+9.8,player.z+11.4);
    if(dd<5&&dd>1.6){
      var fx2=-Math.sin(player.yaw),fz2=-Math.cos(player.yaw);
      var dot2=((-9.8-player.x)*fx2+(-11.4-player.z)*fz2)/dd;
      if(dot2<0.2){dollTurned=true;dollHead.rotation.y=2.6;SFX.creak();
        setTimeout(function(){if(state==="playing")toast("人形の顔の向きが、変わっている。",2.8)},600)}
    }
  }
  if(mirrorFigure){
    var md=Math.hypot(player.x-21.6,player.z+6);
    mirrorFigure.visible=md<4.5&&md>1.4&&(Math.sin(t*0.7)>-0.2);
    if(mirrorFigure.visible&&!scareDone.mirror&&md<3.4){
      scareDone.mirror=true;SFX.sting();
      toast("鏡の中にだけ、誰かが立っている。振り返ると——いない。",3.4);
    }
  }
  if(!scareDone.wheelchair){
    var wd=Math.hypot(player.x-scareWheelchair.position.x,player.z-scareWheelchair.position.z);
    if(wd<6&&wd>2.5){scareDone.wheelchair=true;lumpState.wcT=0;SFX.creak()}
  }
  if(scareDone.wheelchair&&lumpState.wcT!==undefined&&lumpState.wcT<1){
    lumpState.wcT+=dt/2.6;
    scareWheelchair.position.x+=dt*0.55;
    scareWheelchair.rotation.y+=dt*0.22;
    if(Math.random()<dt*2)SFX.creak();
  }
  if(!lumpState.done){
    var ld=Math.hypot(player.x-3,player.z+9.2);
    if(ld<4.2&&!lumpState.active){lumpState.active=true;lumpState.t=0}
    if(lumpState.active){
      lumpState.t+=dt;
      var k=Math.sin(Math.min(1,lumpState.t/2.4)*Math.PI);
      blanketLump.scale.y=0.42+k*0.55;
      blanketLump.position.y=1.08+k*0.16;
      if(lumpState.t>2.4){lumpState.done=true;blanketLump.scale.y=0.42;blanketLump.position.y=1.08;
        toast("手術台の毛布が、ゆっくり盛り上がって、沈んだ。",3)}
    }
  }
  if(altarSilhouette){
    var s=1+Math.sin(t*1.6)*0.05;
    altarSilhouette.scale.set(s,1.25*s,s);
  }
  monitorMats.forEach(function(mm){
    var k=mm.flat?(Math.sin(t*2+mm.seed)>0.7?1:0.55):
      0.82+0.18*Math.sin(t*3.2+mm.seed);
    mm.mat.color.setScalar(k);
  });
  var evNow=horrorEv.active;
  surgLights.forEach(function(sl){
    var on=powerOn?1:0.25;
    if(sl.flickery)
      on*=1-flickerAmp()*0.8*Math.pow(Math.max(0,Math.sin(t*1.9+sl.seed)),6);
    on*=1-blackoutK();
    if(evNow&&evNow.kind==="surgOff"){
      var sk=clamp(Math.min(evNow.t/0.45,(evNow.dur-evNow.t)/0.6),0,1);
      on*=1-(0.55+0.4*flickerAmp())*sk;
    }
    sl.light.intensity=13*on;
    sl.mat.emissiveIntensity=2.2*on;
  });
  mistPlanes.forEach(function(mp){
    mp.mesh.position.x=mp.baseX+Math.sin(t*0.16+mp.seed)*1.6;
    mp.mesh.material.opacity=(0.05+0.03*Math.sin(t*0.4+mp.seed))*
      (1+horrorEv.mistBoost*1.8);
  });
  fridgeDoors.forEach(function(fd){
    if(fd.timer>0){fd.timer-=dt;if(fd.timer<=0)fd.target=0}
    fd.open+=clamp(fd.target-fd.open,-dt*1.8,dt*1.8);
    fd.hinge.rotation.y=-1.85*fd.open;
  });
  /* floor ambience: monitor beeps / clock ticks / fridge hum */
  ambFloorT-=dt;
  if(ambFloorT<=0&&state==="playing"&&blackout.t<=0){
    var fl2=currentFloor();
    if(fl2===4){
      ambFloorT=rand(5,10);
      if(Math.random()<0.55)SFX.clunk();
      else if(Math.random()<0.4)whisperVoice();
      else SFX.creak();
    }else if(fl2===3){
      ambFloorT=1.0;
      var cd=Math.hypot(player.x-60.5,player.z-8.4);
      clockTick(clamp(0.05-cd*0.0022,0.006,0.045));
    }else if(fl2===2){
      ambFloorT=rand(2.6,5.2);
      if(Math.random()<0.72)ecgBlip(false);else metalTick(0.009);
    }else ambFloorT=2;
  }
  updateFloorHorror(dt,t,mul);
}
var ambFloorT=3;

/* ================= MAIN LOOP ================= */
var clock=new THREE.Clock(),elapsed=0,titlePan=0,lastFrameT=0;
var currentFps=0,fpsFrames=0,fpsWindowT=0,frameEmaMs=16.7,perfCheckT=0,lastMenuFrameT=0;
/* ---- heat: distance culling + fixed light count ----
   The hospital is one big scene (~3900 meshes, 40+ point lights).
   Fog hides everything past ~30m, so small static props beyond that
   are switched off. Big geometry (walls/floors) is never culled.

   Lights: exactly `cap` static point lights are visible at ALL
   times — the nearest ones, swapped by identity as the player
   walks. The count must never change during play: three.js bakes
   the light count into every shader program, so one light more or
   less (the old "nearest N within 26m" rule did this constantly
   while walking) recompiles all materials and freezes the frame
   for a few hundred ms on a phone. Dynamic lights (fill, vaccine,
   the ally pool) are excluded here and stay counted at intensity 0.
   Selection is weighted by each light's reach so a 2.6m document
   glow only wins a slot when the player is actually close, instead
   of stealing it from a ceiling light across the room. */
var cullables=null,cullLights=null,cullLightT=0,cullCursor=0;
function collectCullables(){
  cullables=[];cullLights=[];
  var wp=new THREE.Vector3();
  scene.traverse(function(o){
    if(o.isPointLight){
      if(o.userData&&o.userData.dynamicLight)return;
      o.getWorldPosition(wp);
      var reach=o.distance>0?o.distance:10;
      cullLights.push({l:o,x:wp.x,z:wp.z,inv:1/(reach*reach),score:0});
      return;
    }
    if(!o.isMesh||!o.geometry)return;
    var n=o,skip=false;
    while(n){if(n.userData&&n.userData.noCull){skip=true;break}n=n.parent}
    if(skip)return;
    var mat=o.material;
    if(!mat)return;
    if(!o.geometry.boundingSphere)o.geometry.computeBoundingSphere();
    var r=o.geometry.boundingSphere?o.geometry.boundingSphere.radius:0;
    var sc=Math.max(o.scale.x,o.scale.y,o.scale.z);
    var par=o.parent;
    while(par&&par!==scene){sc*=Math.max(par.scale.x,par.scale.y,par.scale.z);par=par.parent}
    if(r*sc>5)return; /* walls and floors stay */
    o.getWorldPosition(wp);
    cullables.push({o:o,x:wp.x,z:wp.z,culled:false});
  });
}
function updateCulling(dt,full){
  if(!cullables)collectCullables();
  var cx=camera.position.x,cz=camera.position.z;
  var far=SETTINGS.quality==="low"?28:34,near=far-4;
  var far2=far*far,near2=near*near;
  /* mesh sweep is spread over several frames: toggling hundreds of
     props (and uploading the newly-seen ones) in a single frame is
     its own hitch, so each frame handles one slice */
  var total=cullables.length;
  var slice=full?total:Math.ceil(total/6);
  for(var s=0;s<slice;s++){
    var c=cullables[cullCursor];
    cullCursor=(cullCursor+1)%total;
    var dx=c.x-cx,dz=c.z-cz,d2=dx*dx+dz*dz;
    if(!c.culled&&d2>far2){c.culled=true;c.o.visible=false}
    else if(c.culled&&d2<near2){c.culled=false;c.o.visible=true}
  }
  cullLightT-=dt;
  if(cullLightT>0&&!full)return;
  cullLightT=0.3;
  /* static slots; +6 dynamic lights (fill, vaccine, 4 ally pool)
     are always counted on top of these */
  var cap=SETTINGS.quality==="high"?(isTouch?11:18):
    SETTINGS.quality==="mid"?(isTouch?8:12):(isTouch?5:6);
  for(var i=0;i<cullLights.length;i++){
    var e=cullLights[i],lx=e.x-cx,lz=e.z-cz;
    e.score=(lx*lx+lz*lz)*e.inv;
  }
  cullLights.sort(function(a,b){return a.score-b.score});
  for(var j=0;j<cullLights.length;j++)
    cullLights[j].l.visible=j<cap; /* exactly cap, always */
}
/* Boot warm-up: compile every shader program for the fixed light
   count up front, and upload textures in small slices over the
   first frames, instead of paying first-sight compiles/uploads as
   freezes while walking. Hidden meshes (enemies, boss, vaccine
   parts) are unhidden for the compile only — lights are NOT, so
   the compiled variant matches the in-game light count exactly.
   compileAsync keeps this off the critical path where the GPU
   supports parallel shader compilation. */
var warmTexQueue=[];
function warmUpRenderer(){
  try{
    if(!cullables)collectCullables();
    updateCulling(1,true);
    var seen={},hidden=[];
    scene.traverse(function(o){
      if(o.visible===false&&!o.isLight)hidden.push(o);
      var mats=o.material?(Array.isArray(o.material)?o.material:[o.material]):[];
      mats.forEach(function(m){
        for(var k in m){
          var v=m[k];
          if(v&&v.isTexture&&!seen[v.uuid]){
            seen[v.uuid]=true;warmTexQueue.push(v);
          }
        }
      });
    });
    hidden.forEach(function(o){o.visible=true});
    if(renderer.compileAsync){
      var p=renderer.compileAsync(scene,camera);
      if(p&&p.catch)p.catch(function(){});
      /* also precompile the shadow-off variants, so the one-way
         load-shed that disables the flashlight shadow does not
         pay a full recompile mid-walk */
      if(flash.castShadow){
        flash.castShadow=false;
        var p2=renderer.compileAsync(scene,camera);
        if(p2&&p2.catch)p2.catch(function(){});
        flash.castShadow=true;
      }
    }else renderer.compile(scene,camera);
    hidden.forEach(function(o){o.visible=false});
  }catch(e){/* warm-up is an optimisation; never block boot on it */}
}
function pumpWarmTextures(){
  if(!warmTexQueue.length||!renderer.initTexture)return;
  var n=state==="playing"?2:6;
  for(var i=0;i<n&&warmTexQueue.length;i++){
    try{renderer.initTexture(warmTexQueue.shift())}catch(e){}
  }
}
function animate(now){
  requestAnimationFrame(animate);
  now=now||performance.now();
  var cap=SETTINGS.fpsCap==="max"?0:+SETTINGS.fpsCap||60;
  if(cap&&lastFrameT){
    var interval=1000/cap;
    if(now-lastFrameT<interval-0.6)return;
    /* keep cadence phase so pacing does not drift/jitter */
    lastFrameT=now-((now-lastFrameT)%interval);
  }else lastFrameT=now;
  if(document.body.classList.contains("portrait-notice")&&
     !document.body.classList.contains("portrait-proceed"))return;
  if(state!=="playing"&&state!=="leaving"){
    /* title / menus / pause: cap rendering at ~10fps for heat */
    if(now-lastMenuFrameT<100)return;
    lastMenuFrameT=now;
  }
  var frameStart=performance.now();
  try{step()}catch(e){
    var d=$("errBox")||document.createElement("div");
    d.id="errBox";d.textContent=t("エラー: ")+e.message;document.body.appendChild(d);
  }
  pumpWarmTextures();
  var frameMs=performance.now()-frameStart;
  frameEmaMs=frameEmaMs*0.92+Math.min(frameMs,80)*0.08;
  /* presented-frame interval (what the player feels), as opposed to
     CPU time inside step(): a GPU-bound phone has low CPU time and
     still judders, which the old CPU-only check could not see */
  if(lastStepT&&(state==="playing"||state==="leaving")&&
     (animate._ls==="playing"||animate._ls==="leaving")){
    var presented=now-lastStepT;
    if(presented>0&&presented<5000){
      intervalEmaMs=intervalEmaMs*0.94+Math.min(presented,100)*0.06;
      frameStats.push(presented);
      if(frameStats.length>900)frameStats.splice(0,300);
    }
  }
  lastStepT=now;animate._ls=state;
  fpsFrames++;
  if(now-fpsWindowT>=500){
    currentFps=fpsFrames*1000/Math.max(1,now-fpsWindowT);
    fpsFrames=0;fpsWindowT=now;
    if(SETTINGS.showFps){
      var chip=$("fpsChip");
      if(chip)chip.textContent=Math.round(currentFps)+" fps";
    }
    var setFps=$("setFpsNow");
    if(setFps)setFps.textContent=Math.round(currentFps);
  }
  /* Auto load-shedding, ONE-WAY only: drawing buffer steps down,
     then the flashlight shadow goes off — and neither ever steps
     back up during play. The old up-down cycle resized the buffer
     (realloc) and toggled the shadow (full shader recompile) every
     few seconds while walking, which read as repeated freezing.
     A step also needs sustained overload (two checks, 2s apart,
     after a grace period at run start), not one slow frame.
     Changing the quality setting resets this (in applySettings).
     Quality and fps-cap settings stay as the player chose them. */
  if(now-perfCheckT>2000){
    perfCheckT=now;
    var budgetMs=cap?1000/cap:8.3;
    var overloaded=(state==="playing"||state==="leaving")&&
      now>shedArmT&&
      (intervalEmaMs>budgetMs*1.15||frameEmaMs>budgetMs*0.95);
    if(overloaded){
      shedStrikes++;
      if(shedStrikes>=2){
        shedStrikes=0;
        if(dynScale>0.6){dynScale=Math.max(0.6,dynScale*0.85);
          applyPixelRatio()}
        else if(perfTier<2){perfTier=2;flash.castShadow=false}
      }
    }else shedStrikes=0;
  }
}
var frameStats=[];
window.__onryoFrameStats=function(reset){
  var f=frameStats.slice().sort(function(a,b){return a-b});
  if(reset)frameStats.length=0;
  if(!f.length)return{frames:0};
  var q=function(p){return Math.round(f[Math.min(f.length-1,
    Math.floor(f.length*p))]*10)/10};
  return{frames:f.length,
    avg:Math.round(f.reduce(function(a,b){return a+b},0)/f.length*10)/10,
    p50:q(0.5),p95:q(0.95),p99:q(0.99),
    max:Math.round(f[f.length-1]*10)/10,
    over33:f.filter(function(x){return x>33}).length,
    over50:f.filter(function(x){return x>50}).length,
    over100:f.filter(function(x){return x>100}).length};
};
window.__onryoPerf=function(){
  var lights=0,pointLights=0,meshes=0,visible=0;
  scene.traverse(function(o){
    if(o.isLight&&o.visible){lights++;if(o.isPointLight)pointLights++}
    if(o.isMesh){meshes++;if(o.visible)visible++}
  });
  return{calls:renderer.info.render.calls,
    triangles:renderer.info.render.triangles,
    programs:renderer.info.programs?renderer.info.programs.length:0,
    pixelRatio:renderer.getPixelRatio(),
    buffer:[renderer.domElement.width,renderer.domElement.height],
    lights:lights,pointLights:pointLights,
    meshes:meshes,visibleMeshes:visible,
    cullables:cullables?cullables.length:0,
    quality:SETTINGS.quality,fpsCap:SETTINGS.fpsCap,
    dynScale:dynScale,perfTier:perfTier,state:state,
    intervalEmaMs:Math.round(intervalEmaMs*10)/10,
    cpuEmaMs:Math.round(frameEmaMs*10)/10,
    shadow:!!(flash&&flash.castShadow),
    shadowSize:flash?flash.shadow.mapSize.x:0};
};
function step(){
  frameNo++;
  var dt=Math.min(clock.getDelta(),0.05);elapsed+=dt;
  updateCulling(dt);
  /* flashlight shadow map: every 2nd frame on desktop, every 3rd
     on touch — a 256px shadow lagging 33ms is invisible in the
     dark, and the shadow pass is a second full draw of casters */
  if(flash&&flash.castShadow&&(state==="playing"||state==="leaving")&&
     frameNo%(isTouch?4:2)===0)renderer.shadowMap.needsUpdate=true;
  updateBlackout(dt); /* every state/area: lights always come back */
  var bossOn=!$("bossBar").classList.contains("hidden");
  if($("hud").classList.contains("boss-on")!==bossOn)
    $("hud").classList.toggle("boss-on",bossOn);
  syncTouchUI();
  var nowT=elapsed;
  if(state==="title"){
    titlePan+=dt*0.05;
    camera.position.set(-19.5+Math.sin(titlePan)*0.8,1.62,11.5);
    camera.rotation.set(-0.03,-0.85+Math.sin(titlePan*0.8)*0.35,0);
    updateLights(dt,nowT);updateFlash();updateDust(dt);
    updateBGM(0.16);
    renderer.render(scene,camera);return;
  }
  if(state==="playing"){
    playTime+=dt;stageTime+=dt;
    updatePlayer(dt,nowT);
    enemies.forEach(function(e){
      var farE=Math.hypot(player.x-e.x,player.z-e.z)>24;
      if(farE&&(frameNo&1))return;
      updateEnemy(e,farE?dt*2:dt,nowT);
    });
    updateDeployed(dt,nowT);
    updateStandby(dt,nowT);
    updateRecruit(dt);
    updateBoss(dt,nowT);
    if(boss.active)dangerLevel=Math.max(dangerLevel,0.85);
    nareVoiceT-=dt;
    if(nareVoiceT<=0){
      nareVoiceT=rand(20,38);
      var nareDeployed=party.some(function(m){
        return m.species==="なれのはて"&&m.deployed});
      if(nareDeployed){
        SFX.moan();
        toast("なれのはて「……う、うぅ……」",2.8);
      }
    }
    updateGuide();
    checkStageArrival();
    updateHorror(dt,nowT);
    var leftP=leftPartner();
    if(leftP&&!leftP.reunited&&state==="playing"&&
       Math.hypot(player.x-leftP.homeX,player.z-leftP.homeZ)<3.6){
      leftP.reunited=true;
      autosave();
      SFX.moan();
      showStory(tf("{name} ― 合流",{name:dispName("アオスライム")}),[
        tf("{place}で、アオスライムが待っていた。\n少し離れた位置で、こちらを向かずに。",
          {place:t(exitWaitSpot().place)}),
        "「……」\n何か言いたいことがあるようで、何も言ってくれない。\n近づいても、その距離は縮まらなかった。",
        "気まずい沈黙のまま、ふたりは出口へ向かった。"
      ],function(){
        state="playing";
        objectiveOverride=null;setStage(hiddenClear?14:11,false);pokeDock();
        toast("合流した。……気まずい距離のまま、出口へ。",3.6);
      });
    }
    creakT-=dt;
    if(creakT<=0){creakT=rand(11,26);SFX.creak()}
    if(!scareDone.tv&&player.x>-11&&player.z>4&&player.x<-3){
      scareDone.tv=true;tvScreen.material.emissiveIntensity=2.4;
      noiseHit(0.6,3000,0.05,"highpass");
      setTimeout(function(){tvScreen.material.emissiveIntensity=0.5},1400);
      toast("テレビが一瞬、砂嵐になった。",2.6);
    }
  }else if(state==="party"||state==="paused"||state==="tutorial"||state==="warn"||state==="recruit"){
    updateDeployed(0,nowT);
    updateStandby(dt,nowT);
  }else if(state==="leaving"){
    updateLeave(dt);
  }
  if(cardDoorOpen&&cardDoorAnim<1){
    cardDoorAnim=Math.min(1,cardDoorAnim+dt*0.55);
    cardDoorPanel.position.z=cardDoorAnim*2.35;
  }
  updateFloorDoors(dt);
  if(state==="playing"){
    var anyCurse=false;
    party.forEach(function(m){
      if(m.curseT>0){m.curseT=Math.max(0,m.curseT-dt);anyCurse=true}
    });
    $("selectedBar").classList.toggle("cursed",anyCurse);
    curseUiT+=dt;
    if(anyCurse||curseUiWas||curseUiT>0.12){updateCurseFill();curseUiT=0}
    curseUiWas=anyCurse;
  }
  updateVaccine(dt,nowT);
  updateExaminableMarkers(nowT);
  updateEffects(state==="playing"?dt:0);
  updateLights(dt,nowT);updateFlash();updateDust(dt);
  updateBGM(dangerLevel);
  renderer.render(scene,camera);
}
function updatePlayer(dt,nowT){
  updateLook(dt);
  var act=deployedAbilities();
  var ix=0,iz=0;
  if(keys[KEYBINDS.up]||keys.ArrowUp)iz+=1;
  if(keys[KEYBINDS.down]||keys.ArrowDown)iz-=1;
  if(keys[KEYBINDS.left]||keys.ArrowLeft)ix-=1;
  if(keys[KEYBINDS.right]||keys.ArrowRight)ix+=1;
  ix+=stickVec.x;iz-=stickVec.y;
  var len=Math.hypot(ix,iz);
  if(len>1){ix/=len;iz/=len;len=1}
  var wantDash=(keys[KEYBINDS.dash]||(KEYBINDS.dash==="ShiftLeft"&&keys.ShiftRight)||dashToggle)&&len>0.1&&!player.crouch&&!player.hiding;
  var dashing=wantDash&&player.stamina>1;
  player._dashing=dashing;
  if(dashing)player.stamina=Math.max(0,player.stamina-27*(act.stamina?0.42:1)*dt);
  else player.stamina=Math.min(100,player.stamina+
    (len>0.1?11:17)*(act.stamina?2.0:1)*dt);
  var speed=(player.hiding?0:player.crouch?1.7:dashing?5.7:3.25)*(act.speed?1.18:1);
  var fx=-Math.sin(player.yaw),fz=-Math.cos(player.yaw);
  var rx=Math.cos(player.yaw),rz=-Math.sin(player.yaw);
  /* analog stick magnitude matters: a slight tilt walks slowly */
  player.x+=(fx*iz+rx*ix)*speed*len*dt;
  player.z+=(fz*iz+rz*ix)*speed*len*dt;
  if(!player.hiding){
    var pp={x:player.x,z:player.z};collideCircle(pp,0.36,colliders);
    if(pp.z>30){
      player.x=clamp(pp.x,28.4,51.6);
      player.z=clamp(pp.z,40.4,69.6);
      if(player.z>64)player.x=clamp(player.x,42.4,45.6);
    }else{
      player.x=clamp(pp.x,-21.5,81.6);
      player.z=clamp(pp.z,-13.5,13.5);
      if(player.x>22&&player.x<28)player.z=clamp(player.z,-2.5,2.5);
      if(player.x>76)player.z=clamp(player.z,-2.5,2.5);
    }
  }
  var moving=len>0.12&&speed>0;
  if(moving&&typeof detailPanelShown==="function"&&detailPanelShown())
    hideDetailPanel();
  if(moving){
    player.bobPhase+=dt*(dashing?11:7.5);
    player.stepAcc+=speed*len*dt;
    if(player.stepAcc>(dashing?2.6:2.1)){
      player.stepAcc=0;SFX.step(dashing);
      var nearE=nearestEnemy(99);
      var nearD=nearE?Math.hypot(player.x-nearE.x,player.z-nearE.z):99;
      if(Math.random()<0.1*SCARE[scareLevel].heart&&nearD>14)
        setTimeout(function(){if(state==="playing")SFX.step(false)},rand(420,680));
    }
  }
  var targetEye=player.hiding?1.25:player.crouch?1.05:1.62;
  player.eyeH+=(targetEye-player.eyeH)*Math.min(1,dt*8);
  var bob=(moving&&!fxReduced())?Math.sin(player.bobPhase)*0.035:0;
  camera.position.set(player.x,player.eyeH+bob,player.z);
  camera.rotation.set(player.pitch,player.yaw,
    (fxReduced()?0:Math.sin(player.bobPhase*0.5)*0.004)+
    (shakeT>0&&!fxReduced()?rand(-0.03,0.03)*shakeT:0));
  var sf=$("staminaFill");
  var stamW=Math.round(player.stamina*2)/2;
  if(sf._w!==stamW){sf._w=stamW;sf.style.width=stamW+"%"}
  sf.classList.toggle("low",player.stamina<28);
  var prompt=$("prompt"),msg="";
  var talkMon=nearestStandby(),docNear=nearestDoc();
  var ik=keyLabel(KEYBINDS.interact);
  var pre=isTouch?t("「調べる」："):ik+"：";
  promptKind="";
  $("btnLeaveHospital").classList.toggle("hidden",!canLeaveHospital());
  if(player.hiding){promptKind="hide";
    msg=isTouch?t("「隠れる」でロッカーから出る"):
      tf("{a} / {b}：ロッカーから出る",{a:ik,b:keyLabel(KEYBINDS.hide)})}
  else if(canLeaveHospital()){promptKind="interact";
    msg=isTouch?t("タップ：病院から出る"):
      tf("{key}：病院から出る",{key:ik})}
  else if(nearVaccine()){promptKind="interact";msg=pre+t("キメラ解除のワクチンを使う")}
  else if(docNear){promptKind="interact";msg=pre+t("書類を読む")}
  else if(nearStairDoor()){promptKind="interact";
    msg=pre+t(gameCleared?"非常階段を下りる（地下霊安室エリアへ）":"非常階段（開かない）")}
  else if(nearMorgueDoor()){promptKind="interact";
    msg=pre+t(doorMorgue.open?"非常階段を上がる":"非常階段")}
  else if(nearestAltarDist()<1.7){promptKind="interact";
    msg=pre+t(slimeMode?"培養液":"培養液（入れ替え・キメラ合体）")}
  else if(talkMon){promptKind="interact";
    msg=pre+tf("{name}と話す（入れ替え）",{name:monDispName(talkMon)})}
  else if(atAltar()){promptKind="interact";
    msg=pre+t(slimeMode?"培養液":"培養液（入れ替え・キメラ合体）")}
  else if(deployedNareInRange()){promptKind="interact";
    msg=pre+tf("{name}と話す（その場でキメラ合体）",{name:dispName("なれのはて")})}
  else if(nearestLocker()){promptKind="hide";
    msg=(isTouch?t("「隠れる」："):keyLabel(KEYBINDS.hide)+"：")+t("ロッカーに隠れる")}
  promptActionable=!!msg;
  if(msg){if(prompt.textContent!==msg){prompt.textContent=msg;
      prompt.setAttribute("aria-label",msg)}
    prompt.classList.remove("hidden");
    prompt.classList.add("tappable")}
  else{prompt.classList.add("hidden");prompt.classList.remove("tappable")}
  /* touch buttons show what is usable right now */
  $("btnInteract").classList.toggle("ready",promptKind==="interact");
  $("btnInteract").classList.toggle("dim",promptKind!=="interact");
  var hideReady=promptKind==="hide";
  $("btnHide").classList.toggle("ready",hideReady);
  $("btnHide").classList.toggle("dim",!hideReady);
  $("btnDash").classList.toggle("on",dashToggle);
  $("btnFlash").classList.toggle("dim",!player.flashOn);
  $("btnFlash").setAttribute("aria-pressed",player.flashOn?"true":"false");
  /* danger from nearest active enemy */
  var danger=0,near=nearestEnemy(99),nearDist=99,anyChase=false;
  enemies.forEach(function(e){
    if(e.active&&e.mode==="chase")anyChase=true;
  });
  if(near){
    nearDist=Math.hypot(player.x-near.x,player.z-near.z);
    danger=Math.max(0,1-nearDist/13);
    if(anyChase)danger=Math.max(danger,0.55);
    heartT-=dt;
    if(nearDist<12&&heartT<=0){
      heartT=0.45+(nearDist/12)*0.75;
      SFX.heart((0.05+(1-nearDist/12)*0.16)*SCARE[scareLevel].heart*(act.calm?0.45:1));
    }
  }
  if(act.calm)danger*=0.55;
  if(playerSafe())danger*=0.18;
  dangerLevel=danger;
  var dangerOp=Math.round(danger*(fxReduced()?0.8:
    0.65+0.35*Math.sin(nowT*5))*50)/50;
  var dangerEl=$("danger");
  if(dangerEl._op!==dangerOp){dangerEl._op=dangerOp;
    dangerEl.style.opacity=dangerOp}
  var warn=act.warn&&near&&nearDist<16;
  var warnEl=$("warnIcon");
  var warnOp=warn?Math.round((0.65+0.35*Math.sin(nowT*7))*20)/20:0;
  if(warnEl._op!==warnOp){warnEl._op=warnOp;warnEl.style.opacity=warnOp}
  if(warn){
    var warnTxt=tf("⚠ {name} が近い…！",{name:dispName(near.name)});
    if(warnEl.textContent!==warnTxt)warnEl.textContent=warnTxt;
  }
  /* safe-zone indicator: shown the whole time you are actually safe,
     and as an explicit countdown while the post-stun grace runs */
  if(catchGraceT>0)catchGraceT=Math.max(0,catchGraceT-dt);
  var sm=safeMon(),altarSafe=inSafeZone();
  var safeNow=!!sm||altarSafe;
  if(safeNow&&!player._wasSafe){
    tone(660,0.5,"sine",0.035,880);tone(990,0.6,"sine",0.025,null,0.12);
  }
  player._wasSafe=safeNow;
  var chip=$("safeChip");
  var chipTxt="",chipOp=0;
  if(safeNow){
    chip.classList.remove("grace");chipOp=1;
    chipTxt=sm?
      tf("✦ 安全地帯（{name}）— 捕まらない",{name:monDispName(sm)}):
      t("✦ 安全地帯（培養槽）— 捕まらない");
  }else if(catchGraceT>0){
    chip.classList.add("grace");chipOp=1;
    chipTxt=tf("⚠ 安全地帯が消えた！ 猶予あと {s}秒——離れて！",{s:catchGraceT.toFixed(1)});
  }else chip.classList.remove("grace");
  if(chip._op!==chipOp){chip._op=chipOp;chip.style.opacity=chipOp}
  if(chipTxt&&chip.textContent!==chipTxt)chip.textContent=chipTxt;
  var glowEl=$("safeGlow"),glowOp=safeNow?1:0;
  if(glowEl._op!==glowOp){glowEl._op=glowOp;glowEl.style.opacity=glowOp}
}
function updateGuide(){
  var sub=subActive();
  var tg=sub?{x:sub.x,z:sub.z}:
    objectiveOverride?objectiveOverride.target:STAGES[stage].target;
  var dx=tg.x-player.x,dz=tg.z-player.z,dist=Math.hypot(dx,dz);
  var fx=-Math.sin(player.yaw),fz=-Math.cos(player.yaw);
  var rx=Math.cos(player.yaw),rz=-Math.sin(player.yaw);
  var rel=Math.atan2(dx*rx+dz*rz,dx*fx+dz*fz);
  $("guideArrow").style.transform="rotate("+rel+"rad)";
  var guideTxt=tf("あと {d} m",{d:dist.toFixed(0)});
  var guideEl=$("guideText");
  if(guideEl._txt!==guideTxt){guideEl._txt=guideTxt;guideEl.textContent=guideTxt}
  var hint="";
  if(sub&&stageTime>35)hint=sub.hint1||"";
  else if(objectiveOverride)hint=objectiveOverride.hint||"";
  else if(stageTime>95)hint=STAGES[stage].hint2;
  else if(stageTime>45)hint=STAGES[stage].hint1;
  if(slimeMode&&/仲間|配合|合体/.test(hint))
    hint="ふたりだけ。配置を変えながら進もう。";
  if($("hint").dataset.ja!==hint){
    $("hint").dataset.ja=hint;
    $("hint").textContent=t(hint);
    if(hint)pokeObjective(6);
  }
  $("guide").classList.toggle("pulse",stageTime>(sub?80:95));
}
function updateLights(dt,t){
  if(flickerT>0)flickerT-=dt;
  var amp=flickerAmp();
  ceilingLights.forEach(function(cl){
    var on=0;
    if(cl.x!==undefined&&
       Math.hypot(player.x-cl.x,player.z-cl.z)>21){
      cl.light.intensity=0;cl.mat.emissiveIntensity=0.25;return;
    }
    if(powerOn){
      on=1;
      if(cl.broken) /* slow smooth dip, never a strobe */
        on=1-amp*0.8*Math.pow(Math.max(0,Math.sin(t*1.6+cl.seed)),6);
      if(flickerT>0)
        on*=1-amp*0.75*(0.5+0.5*Math.sin((2.6-flickerT)*7));
      on*=1-blackoutK(); /* lights-out: smooth die and smooth return */
    }
    cl.light.intensity=on*10;
    cl.mat.emissiveIntensity=on*1.7;
  });
  var flick=1,near=nearestEnemy(99);
  if(near&&state==="playing"){
    var d=Math.hypot(player.x-near.x,player.z-near.z);
    if(d<7)flick=1-amp*0.4*Math.pow(Math.max(0,Math.sin(t*5.2)),3)*(1-d/7);
  }
  /* lights-out swallows the flashlight too: pitch black, smooth both ways */
  flick*=1-0.97*blackoutK();
  flash.intensity=player.flashOn?19*SETTINGS.flash*flick*(bossDark?0.72:1):0;
  var act=deployedAbilities();
  fill.intensity=((player.flashOn?0.9:0.8)+(act.light?1.6:0))*(1-0.92*blackoutK());
  flashCone.visible=player.flashOn&&state!=="title";
  flashCone.material.opacity=0.010*flick;
}
var dustSkip=false;
function updateDust(dt){
  dustSkip=!dustSkip;
  if(dustSkip&&!fxReduced())return;
  dt*=2;
  var pos=dustGeo.attributes.position;
  for(var i=0;i<DUST_N;i++){
    var y=pos.getY(i)-dt*0.045;
    if(y<0.08)y=3.05;
    pos.setY(i,y);
    pos.setX(i,pos.getX(i)+Math.sin(elapsed*0.4+i)*dt*0.02);
    var dx=pos.getX(i)-player.x,dz=pos.getZ(i)-player.z;
    if(dx*dx+dz*dz>260){
      pos.setX(i,player.x+rand(-11,11));
      pos.setZ(i,player.z+rand(-8,8));
    }
  }
  pos.needsUpdate=true;
}
var _dir=new THREE.Vector3(),_down=new THREE.Vector3(0,-1,0);
function updateFlash(){
  camera.getWorldDirection(_dir);
  flash.position.copy(camera.position).addScaledVector(_dir,0.35);
  flash.target.position.copy(camera.position).addScaledVector(_dir,10);
  fill.position.copy(camera.position);
  /* apex 0.45m ahead of the camera: the cone surface never crosses
     the near plane and paints a white wall over the view edge */
  flashCone.position.copy(camera.position).addScaledVector(_dir,3.7);
  flashCone.quaternion.setFromUnitVectors(_down,_dir);
}

/* headless playtest hook: drives the real update functions with a
   simple bot policy so balance runs use shipped logic, not a copy.
   The bot is deliberately human-limited: one dock tap per 0.4s
   (place or recall), real dash stamina, telegraph reactions only
   inside the last 1.6s, spread placements. frameNo advances every
   step exactly as in step() — without it the per-frame caches
   (playerSafe / deployedAbilities / nearestEnemy) freeze for the
   whole fight and the numbers stop meaning anything. */
window.__onryoSim=function(cfg){
  slimeMode=!!cfg.slime;strongestMode=!!cfg.strongest;
  hardMode=!!cfg.hard;slimeModeSelected=slimeMode;
  if(cfg.strongestAbilities)strongestAbilities=cfg.strongestAbilities.slice();
  party.slice().forEach(removeAlly);party=[];nextMonId=1;
  cfg.mons.forEach(function(mc){
    var sp=SPECIES[mc.key];
    createAlly(mc.name||sp.name,mc.depth?"キメラ":sp.name,
      JSON.parse(JSON.stringify(sp.traits)),mc.abilities.slice(),null,
      mc.depth?"キメラ":"","hand",[sp.name],mc.depth||0,!!mc.partner);
  });
  selectedId=party[0].id;
  var bc=BOSS_KINDS[cfg.boss];
  setStage(bc.stage,false);
  player.x=(bc.bounds[0]+bc.bounds[1])/2-4;
  player.z=(bc.bounds[2]+bc.bounds[3])/2;
  player.yaw=Math.PI/2;player.hiding=false;player.crouch=false;
  player.stamina=100;player._dashing=false;
  enemies.forEach(function(e){e.active=false;e.mesh.visible=false;
    e.label.visible=false;e.pendingChoice=false;e.appearing=false;
    e.respawnT=0;e.fading=1});
  bossIntroSeen[cfg.boss]=true;clearRecruitQueue();
  resetBossFight(cfg.boss);
  state="playing";
  window.__onryoGuardNegated=0;
  var dt=0.05,t=0,intercepts=0,collapses=0,redeploys=0,pressures=0;
  var wasSafe=false,prevRoarT=99,repositionT=0,tapT=0;
  var prevDeployed={},prevAttack={};
  party.forEach(function(m){prevDeployed[m.id]=false;prevAttack[m.id]=false});
  /* one dock tap: place the first waiting monster, spread around
     the player on the boss side so one roar / charge lane cannot
     take the whole party at once */
  function deployBot(){
    if(tapT>0)return;
    var targets=handMons().filter(function(m){
      return !m.deployed&&!(m.curseT>0)});
    if(!targets.length)return;
    var m=targets[0];
    var slot=handMons().indexOf(m);
    var ang=Math.atan2(boss.z-player.z,boss.x-player.x);
    var offs=[-1.15,0,1.15],dists=[2.3,1.5,2.3];
    var off=offs[slot%3],dist=dists[slot%3];
    if(party.length===1){off=0;dist=1.7}
    var px=player.x+Math.cos(ang+off)*dist;
    var pz=player.z+Math.sin(ang+off)*dist;
    px=clamp(px,bc.bounds[0]+0.6,bc.bounds[1]-0.6);
    pz=clamp(pz,bc.bounds[2]+0.6,bc.bounds[3]-0.6);
    placeMon(m,px,pz);
    tapT=0.4;
  }
  /* opening placement during the intro, before the clock starts */
  party.forEach(function(m){
    var slot=handMons().indexOf(m);
    var ang=Math.atan2(boss.z-player.z,boss.x-player.x);
    var offs=[-1.15,0,1.15],dists=[2.3,1.5,2.3];
    var off=party.length===1?0:offs[slot%3];
    var dist=party.length===1?1.7:dists[slot%3];
    placeMon(m,
      clamp(player.x+Math.cos(ang+off)*dist,bc.bounds[0]+0.6,bc.bounds[1]-0.6),
      clamp(player.z+Math.sin(ang+off)*dist,bc.bounds[2]+0.6,bc.bounds[3]-0.6));
  });
  var trace=[];
  while(t<240){
    t+=dt;elapsed+=dt;frameNo++;tapT-=dt;
    if(cfg.trace&&Math.abs(t%2)<dt)
      trace.push([Math.round(t),boss.mode,Math.round(boss.x*10)/10,
        Math.round(boss.z*10)/10,Math.round(player.x*10)/10,
        Math.round(player.z*10)/10,
        party.map(function(m){return[m.deployed?1:0,
          Math.round(m.homeX*10)/10,Math.round(m.homeZ*10)/10,
          m.resting?1:0,Math.round((m.stunT||0)*10)/10,
          Math.round((m.crack||0)*100)/100,
          Math.round((m.curseT||0)*10)/10,
          Math.round((m.cooldown||0)*10)/10]}),
        playerSafe()?1:0,Math.round(boss.roarT*10)/10,
        Math.round(player.stamina),boss.hp]);
    /* bot policy */
    if(cfg.policy!=="idle"){
      var dx=0,dz=0;
      var db=Math.hypot(player.x-boss.x,player.z-boss.z)||1;
      var safe=playerSafe();
      var tele=boss.mode==="chase"&&bossCfg().pressure&&boss.roarT<=2.2;
      if(cfg.policy==="minimal"){
        /* minimal = slow reactions: redeploy check every 2.5s,
           no telegraph play, no repositioning */
        repositionT-=dt;
        if(repositionT<=0){repositionT=2.5;deployBot()}
      }else if(cfg.policy==="active"){
        /* telegraph: recall plain monsters caught in the ring one
           tap at a time (chimeras / mud endure in place, the solo
           slime cannot be saved this way), and hold redeployment
           until the pressure has fired instead of placing straight
           back into the ring */
        if(tele&&boss.roarT<=1.6&&tapT<=0){
          var inRing=party.filter(function(m){
            return m.deployed&&!isChimera(m)&&
              m.abilities.indexOf("nare")<0&&
              Math.hypot(m.homeX-boss.x,m.homeZ-boss.z)<=roarRadius()});
          if(inRing.length){hideFromField(inRing[0]);tapT=0.4}
        }
        if(!tele)deployBot();
        /* reposition only when the boss is outside every circle
           and far enough that walking there is not the answer */
        repositionT-=dt;
        if(repositionT<=0&&boss.mode==="chase"&&!tele){
          repositionT=2;
          var anyCover=party.some(function(m){
            return m.deployed&&!(m.stunT>0)&&
              Math.hypot(m.homeX-boss.x,m.homeZ-boss.z)<=monRange(m)+1});
          var farHome=party.filter(function(m){
            return m.deployed&&
              Math.hypot(player.x-m.homeX,player.z-m.homeZ)>monRange(m)+4});
          if(tapT<=0&&((!anyCover&&db>9)||(farHome.length&&db>5))){
            var depAll=farHome.length?farHome:
              party.filter(function(m){return m.deployed});
            if(depAll.length){hideFromField(depAll[0]);tapT=0.4}
          }
        }
      }
      if(!safe||db<2.2){dx+=(player.x-boss.x)/db;dz+=(player.z-boss.z)/db}
      if(tele&&!safe){dx+=(player.x-boss.x)/db*1.2;dz+=(player.z-boss.z)/db*1.2}
      if(boss.mode==="chargeTele"&&cfg.policy==="active"){
        /* sidestep the charge lane */
        dx+=-(player.z-boss.z)/db*1.6;dz+=(player.x-boss.x)/db*1.6;
      }
      /* flee summoned minions too, not only the boss */
      enemies.forEach(function(e){
        if(!e.active||e.appearing||e.pendingChoice)return;
        var ed=Math.hypot(player.x-e.x,player.z-e.z)||1;
        if(ed<4&&!safe){dx+=(player.x-e.x)/ed*0.9;
          dz+=(player.z-e.z)/ed*0.9}
      });
      var dep=party.filter(function(m){return m.deployed&&!(m.stunT>0)});
      if(dep.length){
        var cx=0,cz=0;dep.forEach(function(m){cx+=m.homeX;cz+=m.homeZ});
        cx/=dep.length;cz/=dep.length;
        var dc=Math.hypot(cx-player.x,cz-player.z)||1;
        if(dc>1.2){var pull=safe?0.8:1.35;
          dx+=(cx-player.x)/dc*pull;dz+=(cz-player.z)/dc*pull}
        /* anchor: while a circle protects you, do not flee out of
           it into the open — hug its far edge instead */
        var anchor=null,ad=1e9;
        dep.forEach(function(m){
          var d=Math.hypot(player.x-m.homeX,player.z-m.homeZ);
          if(d<ad){ad=d;anchor=m}});
        if(anchor&&safe&&db>1.8&&ad>safeRange(anchor)*0.8){
          dx+=(anchor.homeX-player.x)/(ad||1)*1.6;
          dz+=(anchor.homeZ-player.z)/(ad||1)*1.6;
        }
      }
      var dl=Math.hypot(dx,dz);
      if(dl>0.01){
        var act=deployedAbilities();
        var wantDash=(db<4.5||!safe)&&dl>0.55;
        var dashing=wantDash&&player.stamina>1;
        player._dashing=dashing;
        if(dashing)player.stamina=Math.max(0,
          player.stamina-27*(act.stamina?0.42:1)*dt);
        else player.stamina=Math.min(100,player.stamina+
          11*(act.stamina?2.0:1)*dt);
        /* analog-stick magnitude: opposing pulls cancel into a
           slow drift, not a full-speed dash in the net direction */
        var spd=(dashing?5.7:3.25)*(act.speed?1.18:1)*Math.min(1,dl);
        var ox=player.x,oz=player.z;
        player.x+=dx/dl*spd*dt;player.z+=dz/dl*spd*dt;
        var pp={x:player.x,z:player.z};
        collideCircle(pp,0.35,wallBlockers);
        player.x=clamp(pp.x,bc.bounds[0]+0.4,bc.bounds[1]-0.4);
        player.z=clamp(pp.z,bc.bounds[2]+0.4,bc.bounds[3]-0.4);
        /* wedged on a wall: slide sideways like a human would */
        if(Math.hypot(player.x-ox,player.z-oz)<spd*dt*0.3){
          player.x=clamp(ox-dz/dl*spd*dt,bc.bounds[0]+0.4,bc.bounds[1]-0.4);
          player.z=clamp(oz+dx/dl*spd*dt,bc.bounds[2]+0.4,bc.bounds[3]-0.4);
          var pp2={x:player.x,z:player.z};
          collideCircle(pp2,0.35,wallBlockers);
          player.x=pp2.x;player.z=pp2.z;
        }
        /* never step into the culture room mid-fight: the boss
           vanishes and respawns at full HP, which is a retreat,
           not a fight the bot is trying to win */
        if(inCultureRoom()){
          var sx2=clamp(ox-dz/dl*spd*dt,bc.bounds[0]+0.4,bc.bounds[1]-0.4);
          var sz2=clamp(oz+dx/dl*spd*dt,bc.bounds[2]+0.4,bc.bounds[3]-0.4);
          var pp3={x:sx2,z:sz2};collideCircle(pp3,0.35,wallBlockers);
          player.x=pp3.x;player.z=pp3.z;
          if(inCultureRoom()){player.x=ox;player.z=oz}
        }
      }
    }
    enemies.forEach(function(e){if(e.active)updateEnemy(e,dt,elapsed)});
    updateDeployed(dt,elapsed);
    updateBoss(dt,elapsed);
    if(catchGraceT>0)catchGraceT=Math.max(0,catchGraceT-dt);
    /* recruit offers pause the real game; the bot declines at once
       so a banished minion never ends the run as a fake loss */
    if(state==="recruit")declineRecruit(false);
    party.forEach(function(m){
      if(m.curseT>0)m.curseT-=dt;
      if(m.deployed&&!prevDeployed[m.id]&&t>0.2)redeploys++;
      prevDeployed[m.id]=m.deployed;
      var atk=m.attackT>0;
      if(atk&&!prevAttack[m.id])intercepts++;
      prevAttack[m.id]=atk;
    });
    if(boss.roarT>prevRoarT+1)pressures++;
    prevRoarT=boss.roarT;
    var safeNow=playerSafe();
    if(wasSafe&&!safeNow&&boss.active&&boss.mode==="chase")collapses++;
    wasSafe=safeNow;
    if(boss.hp<=0||boss.mode==="defeated")
      return{win:true,time:t,intercepts:intercepts,collapses:collapses,
        redeploys:redeploys,pressures:pressures,
        negated:window.__onryoGuardNegated||0,hp:boss.hp,trace:trace};
    if(state!=="playing")
      return{win:false,time:t,intercepts:intercepts,collapses:collapses,
        redeploys:redeploys,pressures:pressures,
        negated:window.__onryoGuardNegated||0,hp:boss.hp,state:state,trace:trace};
  }
  return{win:false,timeout:true,time:t,intercepts:intercepts,
    collapses:collapses,redeploys:redeploys,pressures:pressures,
    negated:window.__onryoGuardNegated||0,hp:boss.hp,trace:trace};
};
window.__onryoDebug={
  fusionPreview:fusionPreview,capAbilities:capAbilities,
  species:function(){return SPECIES},abilities:function(){return ABILITIES},
  party:function(){return party},state:function(){return state},
  endings:function(){return endingsSeen},
  progressByMode:function(){return progressByMode},
  selectedMode:function(){return selectedModeKey()},
  setMode:setSelectedMode,hardUnlocked:function(){return hardUnlocked()},
  trueHint:trueEndHintVisible,
  openParty:openParty,closeParty:closeParty,renderParty:renderParty,
  fuseSel:function(){return fuseSel},
  setFuseSel:function(a,b){fuseSel={a:a,b:b};fuseAbSel=null;fuseAbKey="";
    renderParty()},
  createAlly:createAlly,spAbilities:spAbilities,
  undiscoveredHint:undiscoveredFusionHint,recipeKind:recipeKind,monDispName:monDispName,iconTraits:iconTraits,
  /* screen-layout debug: open every screen in a known state so a
     headless pass can measure buttons/chips/text at each device
     size (overflow, covered, vertical text collapse) */
  setLanguage:setLanguage,
  setState:function(s){state=s},
  openSettings:openSettings,closeSettings:closeSettings,
  setSettingsTab:function(tab){settingsTab=tab;renderSettings(true)},
  openLayoutEditor:openLayoutEditor,closeLayoutEditor:closeLayoutEditor,
  openLog:openLog,closeLog:closeLog,
  setLogTab:function(tab){logTab=tab;renderLog()},
  setPartyTab:function(tab){partyTab=tab;renderParty()},
  showTutorial:showTutorial,
  setTutorialStep:function(n){tutorialStep=n;renderTutorial()},
  tutorialCount:function(){return TUTORIAL.length},
  showStory:showStory,
  openSwap:function(id){openSwap(monById(id))},
  showMonDetail:function(id){showMonDetail(monById(id))},
  hideMonDetail:hideMonDetail,
  pauseGame:pauseGame,gameOver:gameOver,
  renderStrongestSelection:renderStrongestSelection,
  startPartnerWarn:function(a,b){startPartnerWarn(monById(a),monById(b))},
  openDeleteSaveConfirm:openDeleteSaveConfirm,
  showLeaveTableau:showLeaveTableau,
  setLeaveKind:function(kind,trueEnd){
    leaveTrueEnd=!!trueEnd;leaveUnderground=false;
    var p=party.filter(function(m){return m.partner})[0];
    if(p){p.restored=kind==="bad2";p.species=kind==="bad1"?"なれのはて":"アオスライム"}
  },
  setParty:function(specs){
    party.slice().forEach(removeAlly);party=[];nextMonId=1;
    fuseSel={a:null,b:null};swapSel={standby:null,hand:null};
    var ids=specs.map(function(mc){
      var sp=SPECIES[mc.key];
      return createAlly(mc.name||sp.name,
        mc.speciesName||(mc.depth?"キメラ":sp.name),
        JSON.parse(JSON.stringify(sp.traits)),
        (mc.abilities||spAbilities(sp)).slice(),null,
        mc.rarityText||(mc.depth?"キメラ":""),
        mc.location||"hand",[sp.name],mc.depth||0,!!mc.partner).id;
    });
    selectedId=ids[0];refreshSelectedUI();
    return ids;
  },
  unlockAll:function(){
    slimeModeUnlocked=true;
    MODE_KEYS.forEach(function(k){
      clearRecords[k]={surface:true,escape:true,trueEnd:k==="party",
        bad1:true,bad2:k!=="slime"}});
    endingsSeen={surface:true,escape:true,trueEnd:false,bad1:true,bad2:false};
    refreshTitleSaveUI();
  },
  setProgress:function(){
    saveData=saveData||{};
    saveData.progressByMode={party:{stage:2,party:[1,2,3]},
      partyHard:{stage:1,party:[1,2]},slime:{stage:3,party:[1]},
      strongest:{stage:0,party:[1]}};
    refreshTitleSaveUI();
  },
  fillRecords:function(){
    DOCS.forEach(function(d){docsRead[d.id]=true});
    Object.keys(DEX).forEach(function(n){
      dexSeen[n]=true;ownedSpecies[n]=true;
      defeatedSpecies[n]=true;fusedSpecies[n]=true});
    storyLog=DOCS.slice(0,4).map(function(d){
      return{title:d.title,body:d.pages.join("\n\n")}});
  },
  showRecruit:function(key){
    activeRecruit={key:key,appearing:true,pendingChoice:true};
    renderRecruit();
    $("recruitScreen").classList.remove("hidden");
  },
  setSetting:function(key,val){
    SETTINGS[key]=val;applySettings();applyStickSettings();
  },
  setTrueCleared:function(){
    trueEndCleared=true;applyTrueClearedTitle();refreshTitleSaveUI();
  }
};
/* init */
applyLoadedSave();
if(!progressForMode(selectedModeKey()))resetParty();
resetWorldForStage(0);setStage(0,false);placeAtCheckpoint();
applySettings();
applyStickSettings();
applyStaticI18n();
refreshLabelsI18n();
camera.position.set(player.x,1.62,player.z);
refreshSelectedUI();
buildLangGrid($("langGrid"),SETTINGS.lang);
if(!langChosen)$("langScreen").classList.remove("hidden");
$("langGrid").addEventListener("click",function(e){
  var btn=e.target.closest("[data-lang]");if(!btn)return;
  initAudio();resumeAudio();
  setLanguage(btn.getAttribute("data-lang"));
  $("langScreen").classList.add("hidden");
});
/* pay texture-upload + shader-compile cost behind the boot loader,
   not as freezes while walking */
warmUpRenderer();
/* world built and every button wired: lift the boot loader */
window.__onryoReady=true;
var bootEl=$("bootScreen");if(bootEl)bootEl.classList.add("hidden");
animate();
})();
