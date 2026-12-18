'use strict';
/* 物件データは data/homes.json で管理します（編集方法は data/README.md） */
const by=id=>document.getElementById(id), ui=by('sheet'), viewer=by('viewer');
const icon=name=>'<svg aria-hidden="true" class="icon"><use href="#'+name+'"/></svg>';
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]);
const hours=['10:00','11:30','13:30','15:00'],interests=['日当たり','収納','水回り','駐車場','周辺環境','改修内容'];
const MAX_COMPARE=4,MAX_SLIDES=5,AUTOPLAY_MS=0/* 自動送りする場合はミリ秒（例 7000） */,key='shinsei-home.v2';
let homes=[],byId=new Map(),slides=[],local=true,plan=null,active=0,timer=0,slideTimer=0;
const favorites=new Set();
const home=id=>byId.get(String(id));
const pic=h=>esc(h.image), thumb=h=>esc(h.thumb||h.image);
const yen=h=>Number(h.cost).toLocaleString('ja-JP');
const cost=h=>'<span class="price">'+yen(h)+'<small>万円</small></span>';
const place=h=>'<span class="location">'+icon('pin')+esc(h.pref)+esc(h.city)+'</span>';
const badge=h=>h.sample?'<span class="badge">サンプル</span>':'';
const pad=n=>String(n).padStart(2,'0');

function read(){try{return JSON.parse(localStorage.getItem(key))||{}}catch{local=false;return {}}}
function save(){try{localStorage.setItem(key,JSON.stringify({favorites:[...favorites],plan}));local=true}catch{local=false}}
function validPlan(p){return !!(p&&home(p.id)&&/^\d{4}-\d{2}-\d{2}$/.test(p.day)&&hours.includes(p.time)&&Array.isArray(p.notes)&&p.notes.every(n=>interests.includes(n)))}
function toast(s){
 const el=by('noticeToast');clearTimeout(timer);(ui.open?ui:document.body).append(el);el.textContent=s;el.classList.add('up');timer=setTimeout(()=>el.classList.remove('up'),2400)
}
/* 比較対象：お気に入りが2件以上ならお気に入り、なければ表示中の物件（最大4件） */
function compareSet(){
 const favList=homes.filter(h=>favorites.has(h.id));
 const src=favList.length>=2?favList:homes;
 return {list:src.slice(0,MAX_COMPARE),fromFav:favList.length>=2,total:src.length};
}
const compareText=()=>{const n=compareSet().list.length;return n>=2?n+'邸を比較する':'物件を比較する'};

const favBtn=(id,label=false)=>'<button class="favBtn '+(label?'outline word':'circle')+'" data-go="fav" data-id="'+esc(id)+'">'+icon('heart')+(label?'<span></span>':'')+'</button>';
function refresh(){
 document.querySelectorAll('.favBtn').forEach(btn=>{
  const h=home(btn.dataset.id);if(!h)return;const on=favorites.has(h.id);
  btn.setAttribute('aria-label',h.name+'をお気に入り'+(on?'から外す':'に追加'));btn.setAttribute('aria-pressed',on);
  if(btn.classList.contains('word'))btn.querySelector('span').textContent=on?'保存済み':'お気に入り';
 });
 by('favCount').textContent=favorites.size||'';by('planLabel').textContent=plan?'保存したプランを見る':'内覧プランを作る';
 document.querySelector('.navPlan').classList.toggle('saved',!!plan);
 by('compareLabel').textContent=compareText();by('compareCta').hidden=homes.length<2;
}

/* ---------- ヒーロー（カルーセル） ---------- */
function buildHero(){
 slides=(homes.filter(h=>h.featured).length?homes.filter(h=>h.featured):homes).slice(0,MAX_SLIDES);
 const frames=by('frames'),first=frames.querySelector('img');
 frames.innerHTML=slides.map((h,i)=>'<img data-i="'+i+'" '+(i===0&&first&&first.getAttribute('src')===h.image?'src':'data-src')+'="'+pic(h)+'" alt="" width="1774" height="887" decoding="async"'+(i?' fetchpriority="low"':'')+'>').join('');
 by('pager').innerHTML=slides.map((h,i)=>'<button data-go="slide" data-i="'+i+'" aria-label="'+esc(h.city)+'の物件" aria-pressed="false"><img src="'+thumb(h)+'" alt="" loading="lazy" decoding="async"><span>'+esc(h.city)+(h.cityEn?'<small>'+esc(h.cityEn)+'</small>':'')+'</span></button>').join('');
 by('frames').closest('.hero').classList.toggle('single',slides.length<2);
 ['featured','featureFav'].forEach(n=>by(n).disabled=!slides.length);
 const loadRest=()=>frames.querySelectorAll('img[data-src]').forEach(img=>{img.src=img.dataset.src;img.removeAttribute('data-src')});
 if(document.readyState==='complete')setTimeout(loadRest,300);else addEventListener('load',()=>setTimeout(loadRest,300),{once:true});
 slide(0);autoplay();
}
function slide(i){
 if(!slides.length)return;
 active=(i+slides.length)%slides.length;const h=slides[active];
 by('frames').querySelectorAll('img').forEach(img=>{const on=+img.dataset.i===active;if(on&&img.dataset.src){img.src=img.dataset.src;img.removeAttribute('data-src')}img.classList.toggle('show',on)});
 document.querySelectorAll('[data-go="slide"]').forEach(b=>b.setAttribute('aria-pressed',active===+b.dataset.i));
 by('caption').textContent=h.name;
 ['caption','featureFav','featured','full'].forEach(name=>by(name).dataset.id=h.id);refresh();
}
function autoplay(){
 clearInterval(slideTimer);
 if(!AUTOPLAY_MS||slides.length<2||matchMedia('(prefers-reduced-motion: reduce)').matches)return;
 slideTimer=setInterval(()=>{if(!document.hidden&&!ui.open&&!viewer.open)slide(active+1)},AUTOPLAY_MS);
}
const hero=document.querySelector('.hero');let start;
hero.addEventListener('touchstart',e=>{start=e.touches.length===1?e.touches[0]:null},{passive:true});
hero.addEventListener('touchend',e=>{if(!start)return;const dx=e.changedTouches[0].clientX-start.clientX,dy=e.changedTouches[0].clientY-start.clientY;if(Math.abs(dx)>52&&Math.abs(dx)>1.5*Math.abs(dy)){slide(active+(dx>0?-1:1));autoplay()}start=null},{passive:true});
hero.addEventListener('keydown',e=>{if(['ArrowRight','ArrowLeft'].includes(e.key)){e.preventDefault();slide(active+(e.key==='ArrowLeft'?-1:1));autoplay();if(e.target.dataset.go==='slide')document.querySelector('[data-go="slide"][data-i="'+active+'"]').focus()}});
hero.addEventListener('focusin',()=>clearInterval(slideTimer));

/* ---------- 物件一覧 ---------- */
function renderCards(){
 const area=by('area').value,order=by('order').value;
 const list=homes.filter(h=>area==='all'||h.pref===area);
 const sorters={low:(a,b)=>a.cost-b.cost,high:(a,b)=>b.cost-a.cost,big:(a,b)=>b.size-a.size,new:(a,b)=>b.built-a.built};
 if(sorters[order])list.sort(sorters[order]);
 by('cards').innerHTML=list.map((h,i)=>`<article class="home">
 <button class="homeMain" data-go="detail" data-id="${esc(h.id)}">
 <span class="photo"><img src="${thumb(h)}" alt="${esc(h.alt)}" width="800" height="400" ${i<1?'':'loading="lazy" '}decoding="async">${badge(h)}</span>
 ${place(h)}<span class="name">${esc(h.name)}</span>
 <span class="info"><span>${esc(h.layout)}</span><span>${esc(h.size)}㎡</span><span>${esc(h.levels)}</span></span>
 </button>${favBtn(h.id)}
 <div class="homeFoot">${cost(h)}<button data-go="detail" data-id="${esc(h.id)}" aria-label="${esc(h.name)}の詳細を見る">詳細を見る</button></div>
 </article>`).join('');
 by('noHomes').hidden=list.length>0;refresh();
}
by('area').onchange=by('order').onchange=renderCards;
function topbar(){by('mast').classList.toggle('solid',window.scrollY>35)}
window.addEventListener('scroll',topbar,{passive:true});topbar();

/* ---------- ダイアログ ---------- */
const closer='<button class="exit" data-go="close" aria-label="閉じる">'+icon('close')+'</button>';
function detachToast(){const el=by('noticeToast');el.classList.remove('up');document.body.append(el)}
function show(title,content,mode,wide=false){
 detachToast();ui.classList.toggle('wider',wide);ui.dataset.mode=mode;
 ui.innerHTML='<div class="between dialogHead"><h2 id="sheetTitle" tabindex="-1">'+title+'</h2>'+closer+'</div>'+content;
 if(!ui.open)ui.showModal();ui.scrollTop=0;by('sheetTitle').focus({preventScroll:true});refresh()
}
ui.addEventListener('close',()=>{if(ui.contains(by('noticeToast')))detachToast()});
[ui,viewer].forEach(d=>d.addEventListener('click',e=>{if(e.target===d){const r=d.getBoundingClientRect();if(d===viewer||e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)d.close()}}));
function facts(h){return {'間取り':h.layout,'建物面積':h.size+'㎡','土地面積':h.land+'㎡','階数':h.levels,'建築年':h.built+'年','駐車場':h.parking+'台'}}
function detail(h){
 if(!h)return;
 const previous=({favs:'お気に入り',compare:'比較表',result:'診断結果'})[ui.dataset.mode];
 const back=ui.open&&previous?'<button class="simple" data-go="'+ui.dataset.mode+'">'+previous+'に戻る</button>':'';
 show(esc(h.name),`${photoGallery(h,false)}
 <div class="inside details"><div class="between">${place(h)}${cost(h)}</div>
 <p class="desc">${esc(h.text)}</p>
 <dl class="specs">${Object.entries(facts(h)).map(([t,v])=>'<div><dt>'+t+'</dt><dd>'+esc(v)+'</dd></div>').join('')}</dl>
 <div class="extraLine"><p class="fine">${h.sample?'掲載例としてのサンプル物件です（実在しません）。':''}写真はイメージです。</p><button data-go="share" class="simple" data-id="${esc(h.id)}">${icon('link')}リンクをコピー</button></div><div id="linkFallback"></div>
 <button class="simple" data-go="ask" data-id="${esc(h.id)}">${icon('mail')}この物件について問い合わせる</button>
 <div class="dialogFoot">${favBtn(h.id,true)}<button class="primary" data-go="edit" data-id="${esc(h.id)}">${icon('calendar')}内覧日を選ぶ</button></div>${back}</div>`,'detail')
}
function compare(){
 const {list,fromFav,total}=compareSet();
 if(list.length<2){toast('比較できる物件が2件以上ありません');return}
 const rows={'価格':h=>yen(h)+'万円',...Object.fromEntries(Object.keys(facts(list[0])).map(k=>[k,h=>esc(facts(h)[k])])),'特徴':h=>esc(h.feature)};
 const note=fromFav?'お気に入りの物件を比較しています。':'お気に入りに2件以上入れると、選んだ物件だけで比較できます。';
 const over=total>list.length?'（先頭'+list.length+'件を表示。全'+total+'件）':'';
 show('物件を比較',`<div class="inside"><p class="fine compareNote">${note}${over}</p><table class="compareTable" style="--cols:${list.length}" aria-label="${list.length}邸の条件比較"><tbody><tr><th>エリア</th>${list.map(h=>`<td><button class="compMain" data-go="detail" data-id="${esc(h.id)}"><img src="${thumb(h)}" alt="" loading="lazy">${esc(h.city)}<span class="compName"><br>${esc(h.name)}</span></button></td>`).join('')}</tr>
 ${Object.entries(rows).map(([k,f])=>'<tr><th scope="row">'+k+'</th>'+list.map(h=>'<td>'+f(h)+'</td>').join('')+'</tr>').join('')}
 <tr><th></th>${list.map(h=>'<td><button class="simple" data-go="detail" data-id="'+esc(h.id)+'" aria-label="'+esc(h.name)+'の詳細を見る">詳細を見る</button></td>').join('')}</tr></tbody></table>${list.some(h=>h.sample)?'<p class="fine">サンプル物件を含みます。価格・条件は掲載例です。</p>':''}</div>`,'compare',true)
}
function favs(){
 const items=homes.filter(h=>favorites.has(h.id));
 const list=items.map(h=>`<div class="mini"><button class="miniMain" data-go="detail" data-id="${esc(h.id)}"><img class="miniPic" src="${thumb(h)}" alt=""><span><b>${esc(h.name)}</b><small>${esc(h.city)}　${yen(h)}万円</small></span></button>${favBtn(h.id)}</div>`).join('');
 const cmp=items.length>=2?'<button class="primary" data-go="compare">'+Math.min(items.length,MAX_COMPARE)+'邸を比較</button>':'';
 show('お気に入り',`<div class="inside">${items.length?list+'<div class="dialogFoot"><button class="outline" data-go="list">物件一覧へ</button>'+cmp+'</div>':'<div class="empty">'+icon('heart')+'物件のハートを押すと、<br>気になる住まいをここに残せます。<br><button class="primary" data-go="list">物件一覧を見る</button></div>'}</div>`,'favs')
}
function menu(){
 show('メニュー','<div class="inside menuList"><button data-go="quiz">3問で探す</button><button data-go="list">物件一覧</button>'+(renewHome?'<button data-go="renovate">リノベーション</button>':'')+'<button data-go="compare">物件を比較</button><button data-go="favs">お気に入り（'+favorites.size+'件）</button><button data-go="plan">内覧プラン</button><button data-go="goto" data-target="contact">内覧予約・お問い合わせ</button><button data-go="goto" data-target="company">会社情報</button></div>','menu')
}
function dayInJapan(offset=0){return new Date(Date.now()+(9+offset*24)*36e5).toISOString().slice(0,10)}
function formatted(day){return new Intl.DateTimeFormat('ja-JP',{year:'numeric',month:'long',day:'numeric',weekday:'short',timeZone:'Asia/Tokyo'}).format(new Date(day+'T00:00:00+09:00'))}
function edit(id){
 const first=dayInJapan(1), last=dayInJapan(90), current=plan&&plan.id===id?plan:null;
 const choose=(name,type,value,checked)=>'<label><input type="'+type+'" name="'+name+'" value="'+value+'" '+(checked?'checked':'')+(type==='radio'?' required':'')+'><span>'+value+'</span></label>';
 show('内覧プランを作る',`<form id="planForm" class="inside">
 <p class="fine">ご希望を1件、このブラウザに保存できます。保存後「この内容で申し込む」から内覧予約を送信できます。</p>
 <label class="field"><span>内覧したい物件</span><span class="sort"><select name="home" aria-label="内覧したい物件">${homes.map(h=>'<option value="'+esc(h.id)+'" '+(id===h.id?'selected':'')+'>'+esc(h.city)+'　'+esc(h.name)+'</option>').join('')}</select></span></label>
 <label class="field"><span>希望日</span><input aria-label="希望日" type="date" required name="day" min="${first}" max="${last}" value="${current&&current.day>=first&&current.day<=last?current.day:first}"></label>
 <fieldset><legend>希望時間（日本時間）</legend><div class="tabs times">${hours.map(t=>choose('time','radio',t,t===(current?.time||hours[0]))).join('')}</div></fieldset>
 <fieldset><legend>現地で確認したいこと（任意）</legend><div class="tabs">${interests.map(n=>choose('notes','checkbox',n,current?.notes.includes(n))).join('')}</div></fieldset>
 <p role="alert" class="error"></p>
 <button type="submit" class="primary wideAction">${plan?'保存済みのプランを更新':'内覧プランを保存'}</button></form>`,'edit');
 by('planForm').onsubmit=e=>{
  e.preventDefault();const data=new FormData(e.target);
  const p={id:String(data.get('home')),day:data.get('day'),time:data.get('time'),notes:data.getAll('notes')};
  if(!validPlan(p)||p.day<dayInJapan(1)||p.day>dayInJapan(90)){e.target.querySelector('.error').textContent='明日から90日以内の希望日を選んでください。';return}
  plan=p;save();summary(true);
 }
}
function summary(fresh=false){
 if(!plan)return edit(slides[active]?.id||homes[0]?.id);
 const h=home(plan.id),text='内覧希望　'+h.pref+h.city+'「'+h.name+'」\n'+formatted(plan.day)+'　'+plan.time+'（日本時間）'+(plan.notes.length?'\n確認したいこと　'+plan.notes.join('・'):'');
 show('内覧プラン',`<div class="inside">
 ${fresh?'<p class="savedLabel">'+icon('check')+(local?'このブラウザに保存しました':'この画面のみで保持します')+'</p>':''}
 <div class="planImage"><img src="${thumb(h)}" alt="${esc(h.alt)}"></div>
 <p class="summary copyText" id="planText">${esc(text)}</p>
 ${plan.day<dayInJapan(1)?'<p class="error">希望日が近づいたか、過ぎています。新しい日付をお選びください。</p>':''}
 <p class="fine">まだ予約は送信されていません。「この内容で申し込む」から送信してください。</p>
 <p class="desc">${esc(h.focus)}</p>
 <button data-go="apply" class="primary wideAction">${icon('mail')}この内容で申し込む</button>
 <div class="dialogFoot"><button data-go="edit" data-id="${esc(h.id)}" class="outline">内容を変更</button><button data-go="copy" class="outline">${icon('copy')}希望をコピー</button></div>
 <button class="outline printPlan" data-go="print">内覧チェックシートを印刷・PDF保存</button>
 <button class="simple removal" data-go="remove">プランを削除</button></div>`,'summary')
}

/* ---------- 問い合わせフォーム（Netlify Forms） ---------- */
const form=by('contactForm');
function setupForm(){
 form.noValidate=true;
 const homeSel=by('formHome');
 homeSel.insertAdjacentHTML('beforeend',homes.map(h=>{const v=h.city+'　'+h.name+'（'+h.id+'）';return '<option value="'+esc(v)+'" data-id="'+esc(h.id)+'">'+esc(h.city)+'　'+esc(h.name)+(h.sample?'（サンプル）':'')+'</option>'}).join(''));
 form.querySelectorAll('.timeIn').forEach(s=>s.innerHTML='<option value="">時間を選ぶ</option>'+hours.map(t=>'<option>'+t+'</option>').join('')+'<option value="相談したい">時間は相談したい</option>');
 form.querySelectorAll('.dateIn').forEach(d=>{d.min=dayInJapan(1);d.max=dayInJapan(90)});
 by('formPoints').innerHTML=interests.map(n=>'<label><input type="checkbox" value="'+n+'"><span>'+n+'</span></label>').join('');
 form.addEventListener('input',e=>{e.target.closest('.field,.agree')?.classList.remove('bad');if(form.dataset.tried)validate(false)});
 form.addEventListener('submit',e=>{form.dataset.tried=1;if(!validate(true)){e.preventDefault();return}if(/github\.io$/.test(location.hostname)){e.preventDefault();toast('試作版のため、送信はまだ受け付けていません')}});
}
function validate(focus){
 const f=form.elements,errs=[];const bad=el=>{el.closest('.field,.agree').classList.add('bad');errs.push(el)};
 form.querySelectorAll('.bad').forEach(x=>x.classList.remove('bad'));
 const name=f.name.value.trim(),tel=f.tel.value.trim(),mail=f.email.value.trim();
 const msgs=[];
 if(!name){bad(f.name);msgs.push('お名前を入力してください。')}
 if(!tel&&!mail){bad(f.tel);bad(f.email);msgs.push('電話番号かメールアドレスのどちらかを入力してください。')}
 if(tel&&!/^[0-9０-９+＋()\-－ー‐\s]{10,20}$/.test(tel)){bad(f.tel);msgs.push('電話番号は数字とハイフンで入力してください。')}
 if(mail&&!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(mail)){bad(f.email);msgs.push('メールアドレスの形式を確認してください。')}
 const min=dayInJapan(1),max=dayInJapan(90);
 [1,2].forEach(n=>{const d=f['visit'+n+'_date'];if(d.value&&(d.value<min||d.value>max)){bad(d);msgs.push('第'+n+'希望日は明日から90日以内で選んでください。')}});
 if(!f.privacy_agree.checked){bad(f.privacy_agree);msgs.push('個人情報の取扱いへの同意が必要です。')}
 by('checkPoints').value=[...by('formPoints').querySelectorAll(':checked')].map(x=>x.value).join('・');
 by('formError').innerHTML=msgs.map(esc).join('<br>');
 if(errs.length&&focus)errs[0].focus();
 return !errs.length;
}
function fillForm(h,p){
 const sel=by('formHome'),opt=[...sel.options].find(o=>o.dataset.id===h?.id);if(opt)sel.value=opt.value;
 if(p){form.elements.visit1_date.value=p.day;form.elements.visit1_time.value=p.time;by('formPoints').querySelectorAll('input').forEach(c=>c.checked=p.notes.includes(c.value))}
 if(ui.open)ui.close();
 by('contact').scrollIntoView();setTimeout(()=>form.elements.name.focus({preventScroll:true}),400);
 toast(p?'内覧プランの内容を入力しました':'物件を選択しました');
}

/* ---------- クリック操作 ---------- */
document.addEventListener('click',async e=>{
 const b=e.target.closest('button[data-go]');if(!b)return;
 const h=home(b.dataset.id);
 switch(b.dataset.go){
  case 'slide':slide(+b.dataset.i);autoplay();break;
  case 'detail':detail(h);break;
  case 'zoom':if(h)zoom(h,Number(b.dataset.photo||0));break;
  case 'close':b.closest('dialog').close();break;
  case 'list':ui.close();by('homes').scrollIntoView();break;
  case 'goto':ui.close();by(b.dataset.target).scrollIntoView();break;
  case 'menu':menu();break;
  case 'compare':compare();break;
  case 'favs':favs();break;
  case 'fav':{
   if(!h)break;const was=favorites.has(h.id);if(was)favorites.delete(h.id);else favorites.add(h.id);
   save();refresh();if(ui.open&&ui.dataset.mode==='favs')favs();
   toast((was?'お気に入りから外しました':'お気に入りに追加しました')+(local?'':'（一時保存）'));break
  }
  case 'plan':summary();break;
  case 'edit':edit(h?.id);break;
  case 'ask':fillForm(h,null);break;
  case 'apply':fillForm(home(plan?.id),plan);break;
  case 'copy':{
   const el=by('planText');
   try{await navigator.clipboard.writeText(el.textContent);toast('内覧希望をコピーしました')}catch{
    const s=getSelection(),range=document.createRange();range.selectNodeContents(el);s.removeAllRanges();s.addRange(range);toast('選択した文章を長押ししてコピーしてください')
   }break
  }
  case 'remove':show('プランを削除','<div class="inside"><p>保存した内覧プランを削除しますか？</p><div class="dialogFoot"><button data-go="plan" class="outline">戻る</button><button data-go="confirm" class="primary">削除する</button></div></div>','confirm');break;
  case 'confirm':plan=null;save();refresh();ui.close();toast('プランを削除しました');break
 }
});

/* ---------- 起動 ---------- */
function normalize(list){
 const seen=new Set();
 return (Array.isArray(list)?list:[]).filter(h=>h&&h.id!=null&&h.name&&!seen.has(String(h.id))&&seen.add(String(h.id))).map(h=>({...h,id:String(h.id),cost:+h.cost||0,size:+h.size||0,land:+h.land||0,built:+h.built||0,parking:+h.parking||0}));
}
async function boot(){
 try{
  const res=await fetch('data/homes.json',{cache:'no-cache'});if(!res.ok)throw new Error(res.status);
  homes=normalize(await res.json());
 }catch(err){
  by('notice').textContent='物件情報を読み込めませんでした。時間をおいて再度お試しください。';console.warn('homes.json',err);homes=[];
 }
 byId=new Map(homes.map(h=>[h.id,h]));
 const raw=read();
 (Array.isArray(raw.favorites)?raw.favorites:[]).forEach(id=>{if(byId.has(String(id)))favorites.add(String(id))});
 plan=validPlan(raw.plan)?raw.plan:null;
 const prefs=[...new Set(homes.map(h=>h.pref).filter(Boolean))];
 by('area').insertAdjacentHTML('beforeend',prefs.map(p=>'<option>'+esc(p)+'</option>').join(''));
 if(homes.length){
  const samples=homes.filter(h=>h.sample).length;
  by('notice').textContent='全'+homes.length+'件'+(samples?'　※「サンプル」表示の物件は掲載例です。写真・物件情報・価格は架空です。':'　※写真はイメージを含みます。');
 }
 buildHero();renderCards();setupForm();refresh();
 window.homesReady=true;document.dispatchEvent(new Event('homesready'));
}
boot();
