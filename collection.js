'use strict';
/* v2 追加機能：写真ギャラリー・住まい診断（3問）・リノベーション・リンク共有・内覧チェックシート印刷
   すべて data/homes.json から動きます（photos / tags / reason / renovation。書き方は data/README.md） */

/* ---------- 写真ギャラリー ---------- */
function photosOf(h){
 const extra=(Array.isArray(h.photos)?h.photos:[]).filter(p=>p&&p.image).map(p=>({image:p.image,thumb:p.thumb||p.image,alt:p.alt||'',caption:p.caption||'写真'}));
 return [{image:h.image,thumb:h.thumb||h.image,alt:h.alt||'',caption:h.imageCaption||'外観'},...extra];
}
function photoGallery(h,full,index=0){
 const photos=photosOf(h);index=Math.min(Math.max(0,index|0),photos.length-1);const p=photos[index];
 const inner='<img class="galleryMain" src="'+esc(p.image)+'" alt="'+esc(p.alt)+'" width="1774" height="887">';
 const stage=full?'<div class="fullImage">'+inner+'</div>':'<button class="heroPhoto" data-go="zoom" data-id="'+esc(h.id)+'" data-photo="'+index+'" aria-label="写真を拡大">'+inner+'<span class="circle">'+icon('view')+'</span>'+badge(h)+'</button>';
 const choices=photos.length>1?'<div class="photoChoices" role="group" aria-label="写真の切り替え">'+photos.map((ph,i)=>'<button data-go="photo" data-i="'+i+'" aria-pressed="'+(index===i)+'"><img src="'+esc(ph.thumb)+'" alt="" loading="lazy">'+esc(ph.caption)+'</button>').join('')+'</div>':'';
 return '<div class="gallery" data-home="'+esc(h.id)+'" data-index="'+index+'">'+stage+choices+'</div>';
}
function switchPhoto(g,i){
 const h=home(g.dataset.home);if(!h)return;
 const photos=photosOf(h);if(photos.length<2)return;
 i=(i+photos.length)%photos.length;const p=photos[i],img=g.querySelector('.galleryMain');
 g.dataset.index=i;img.src=p.image;img.alt=p.alt;
 g.querySelectorAll('[data-go="photo"]').forEach(b=>b.setAttribute('aria-pressed',Number(b.dataset.i)===i));
 const zoomBtn=g.querySelector('.heroPhoto');if(zoomBtn)zoomBtn.dataset.photo=i;
}
function zoom(h,i=0){
 viewer.innerHTML=closer+photoGallery(h,true,i)+'<p>'+esc(h.city)+'　'+esc(h.name)+'（イメージ）</p>';viewer.showModal();
}
let swipe=null;
document.addEventListener('touchstart',e=>{const g=e.target.closest('.gallery');swipe=g&&e.touches.length===1?{g,start:e.touches[0]}:null},{passive:true});
document.addEventListener('touchend',e=>{
 if(!swipe)return;const {g,start}=swipe,dx=e.changedTouches[0].clientX-start.clientX,dy=e.changedTouches[0].clientY-start.clientY;
 if(Math.abs(dx)>42&&Math.abs(dx)>Math.abs(dy)*1.5)switchPhoto(g,Number(g.dataset.index)+(dx<0?1:-1));
 swipe=null;
},{passive:true});
document.addEventListener('keydown',e=>{
 if(!['ArrowLeft','ArrowRight'].includes(e.key)||e.target.closest('input,select,textarea'))return;
 const g=(viewer.open?viewer:ui.open?ui:null)?.querySelector('.gallery');
 if(g){e.preventDefault();switchPhoto(g,Number(g.dataset.index)+(e.key==='ArrowRight'?1:-1))}
});

/* ---------- リノベーション（ビフォーアフター） ---------- */
let renewHome=null;
function setSplit(val){
 const range=by('revealRange'),box=by('room');
 range.value=val;range.setAttribute('aria-valuetext','改修前 '+val+'%、改修後 '+(100-val)+'%');
 box.style.setProperty('--split',val+'%');
 box.querySelector('.beforeTag').hidden=val<24;box.querySelector('.afterTag').hidden=val>76;
 document.querySelectorAll('[data-go="split"]').forEach(b=>b.setAttribute('aria-pressed',Number(b.dataset.v)===(val===100||val===0?val:50)));
}
function buildRenew(){
 renewHome=homes.find(h=>h.renovation&&h.renovation.before)||null;
 const sec=by('renew');sec.hidden=!renewHome;
 document.querySelectorAll('.renewLink').forEach(a=>a.hidden=!renewHome);
 if(!renewHome)return;
 const r=renewHome.renovation,box=by('room');
 box.querySelector('.after').src=r.after||renewHome.image;box.querySelector('.after').alt=r.afterAlt||'改修後のイメージ';
 box.querySelector('.before').src=r.before;box.querySelector('.before').alt=r.beforeAlt||'改修前のイメージ';
 by('renewTitle').textContent=r.title||'リノベーション';
 by('renewLead').textContent=r.lead||'中央のつまみを左右に動かして、改修前と改修後をご覧ください。';
 by('renewNote').textContent=r.note||'改修前後の写真はイメージを含みます。';
 const go=by('renewGo');go.dataset.id=renewHome.id;go.textContent=renewHome.name+'を見る';
 setSplit(46);
}
by('revealRange').addEventListener('input',e=>setSplit(Number(e.target.value)));

/* ---------- 住まい診断（3問） ---------- */
const hasTag=(h,t)=>Array.isArray(h.tags)&&h.tags.includes(t);
const rooms=h=>parseInt(String(h.layout||'').replace(/[０-９]/g,c=>String.fromCharCode(c.charCodeAt(0)-0xFEE0)),10)||0;
const quizQs=[
 {title:'理想の過ごし方は？',choices:[
  {label:'庭の灯りを眺めてくつろぐ',tag:'garden'},
  {label:'縁側で四季を感じる',tag:'engawa'},
  {label:'朝日が差し込む部屋で過ごす',tag:'light'}]},
 {title:'間取りで大切にしたいのは？',choices:[
  {label:'個室が4つほしい',test:h=>rooms(h)>=4,why:'4LDK以上で、仕事や趣味に使う一室も確保できます。'},
  {label:'平屋で暮らしたい',test:h=>/平屋/.test(h.levels||''),why:'平屋なので、寝室から居間まで階段を使わず移動できます。'},
  {label:'吹き抜けがほしい',test:h=>hasTag(h,'fukinuke'),why:'吹き抜けで1階と2階がつながります。'},
  {label:'特にこだわらない'}]},
 {title:'ご予算の上限は？',choices:[
  {label:'4,000万円',max:4000},{label:'5,000万円',max:5000},{label:'上限を決めずに探す',max:Infinity}]}
];
let answers=[];
function question(step){
 if(!homes.length){toast('物件情報を読み込めていません');return}
 const q=quizQs[step],n=quizQs.length;
 show('3問で探す',`<div class="inside quizBody">
  <div class="between steps"><span>住まい診断</span><span>${step+1} / ${n}</span></div>
  <div class="track"><span style="width:${(step+1)*100/n}%"></span></div>
  <h3>${q.title}</h3>
  <div class="choices">${q.choices.map((c,i)=>{
   const pick=step===0&&c.tag?homes.find(h=>hasTag(h,c.tag)):null;
   return `<button data-go="answer" data-step="${step}" data-i="${i}" aria-pressed="${answers[step]===i}">${pick?'<img src="'+thumb(pick)+'" alt="" loading="lazy">':''}<span>${c.label}</span><i></i></button>`}).join('')}</div>
  ${step?'<button class="simple" data-go="question" data-i="'+(step-1)+'">前の質問に戻る</button>':''}
  <p class="fine">掲載中の${homes.length}件から、条件に近い住まいをご紹介します。回答は送信されません。</p></div>`,'quiz')
}
function matches([mood,layout,limit]){
 const m=quizQs[0].choices[mood],l=quizQs[1].choices[layout],max=quizQs[2].choices[limit].max;
 return homes.filter(h=>h.cost<=max).map(h=>({home:h,rank:(l.test&&l.test(h)?2:0)+(m.tag&&hasTag(h,m.tag)?1:0)}))
  .sort((a,b)=>b.rank-a.rank||a.home.cost-b.home.cost).map(x=>x.home);
}
const miniHome=o=>`<div class="mini"><button class="miniMain" data-go="detail" data-id="${esc(o.id)}"><img class="miniPic" src="${thumb(o)}" alt=""><span><b>${esc(o.name)}</b><small>${esc(o.city)}　${yen(o)}万円</small></span></button>${favBtn(o.id)}</div>`;
function result(){
 if(answers.length<quizQs.length||answers.some(a=>a==null))return question(0);
 const [mood,layout,limit]=answers,list=matches(answers);
 const m=quizQs[0].choices[mood],l=quizQs[1].choices[layout],lim=quizQs[2].choices[limit];
 const adjust='<div class="between adjust"><button class="simple" data-go="question" data-i="2">予算を変更</button><button class="simple" data-go="quiz">最初から選び直す</button></div>';
 if(!list.length){
  const near=[...homes].sort((a,b)=>a.cost-b.cost).slice(0,3);
  show('診断結果',`<div class="inside resultBody"><p class="desc">${lim.label}以内の物件は、いま掲載がありません。価格の近い物件をご覧ください。</p>
   <h4>価格の近い物件</h4>${near.map(miniHome).join('')}${adjust}<p class="fine">回答は送信されません。</p></div>`,'result');return
 }
 const [h,...rest]=list,why=[];
 if(Number.isFinite(lim.max))why.push(lim.label+'以内で探せる物件です。');
 if(l.test&&l.test(h))why.push(l.why);
 if(l.test&&!l.test(h))why.push('「'+l.label+'」というご希望に合う物件は予算内にないため、価格を優先しました。');
 else if(!(m.tag&&hasTag(h,m.tag)))why.push(l.test?'過ごし方よりも間取りを優先して選びました。':'ご希望の過ごし方に近い物件は予算内にないため、価格を優先しました。');
 if(h.reason)why.push(h.reason);
 show('あなたにおすすめの物件',`
 <div class="matchHero"><img src="${pic(h)}" alt="${esc(h.alt)}">${favBtn(h.id)}</div>
 <div class="inside resultBody"><div class="between">${place(h)}${cost(h)}</div><h3>${esc(h.name)}</h3>
 <p class="desc">${esc(why.join(''))}</p>
 <button class="primary wideAction" data-go="detail" data-id="${esc(h.id)}">この物件の詳細を見る</button>
 ${rest.length?'<h4>ほかの候補</h4>'+rest.slice(0,3).map(miniHome).join(''):''}
 ${adjust}
 <p class="fine">${h.sample?'サンプル物件を含む診断結果です。':'掲載中の物件から選んだ結果です。'}回答は送信されません。</p></div>`,'result')
}

/* ---------- リンクのコピー（共有） ---------- */
const homeLink=id=>location.origin+location.pathname+'#home-'+encodeURIComponent(id);
function openLink(){
 if(!location.hash.startsWith('#home-'))return;
 let id;try{id=decodeURIComponent(location.hash.slice(6))}catch{return}
 const h=home(id);if(!h)return;
 if(viewer.open)viewer.close();
 const n=slides.findIndex(s=>s.id===h.id);if(n>=0)slide(n);
 detail(h);
}
window.addEventListener('hashchange',openLink);
ui.addEventListener('close',()=>{if(location.hash.startsWith('#home-'))history.replaceState(null,'',location.pathname+location.search)});
async function copyHome(id){
 const url=homeLink(id);
 try{await navigator.clipboard.writeText(url);toast('物件のリンクをコピーしました')}
 catch{
  const target=by('linkFallback');if(!target)return;
  target.innerHTML='<label>このリンクをコピーできます<input aria-label="物件のリンク" readonly></label>';
  const field=target.querySelector('input');field.value=url;field.focus();field.select();
 }
}

/* ---------- 内覧チェックシート（印刷・PDF保存） ---------- */
const checkPrompts={'日当たり':'午前と午後で、どの窓から光が入るか','収納':'よく使うものを、使う場所の近くに置けるか','水回り':'キッチンや浴室のにおいと換気の様子','駐車場':'車の出し入れやドアを開ける余裕があるか','周辺環境':'窓を開けたときの音や、駅までの道の明るさ','改修内容':'改修の時期・範囲や、記録を確認できるか'};
function printPlan(){
 if(!plan)return;const h=home(plan.id);if(!h)return;
 const items=plan.notes.length?plan.notes:interests;
 let page=by('paper');if(!page){page=document.createElement('section');page.id='paper';document.body.append(page)}
 page.innerHTML=`<div class="between"><img src="media/mark.svg" alt=""><p>新生住宅　SHINSEI JUTAKU</p></div>
 <h2>内覧チェックシート</h2><h3>${esc(h.pref)}${esc(h.city)}　${esc(h.name)}</h3>
 <p>希望日時　${formatted(plan.day)}　${esc(plan.time)}（日本時間）</p>
 <p>${esc(h.layout)}　建物 ${esc(h.size)}㎡　土地 ${esc(h.land)}㎡　駐車場 ${esc(h.parking)}台</p>
 <p class="printTip">${esc(h.focus)}</p>
 ${items.map(n=>'<div class="printItem"><b>□　'+esc(n)+'</b><span>'+esc(checkPrompts[n]||'')+'</span></div>').join('')}
 <p>気づいたこと</p><div class="ruled"></div>
 <small>${h.sample?'掲載例のサンプル物件です。':''}この用紙の作成だけでは内覧予約は成立していません。</small>`;
 window.print();
}
window.addEventListener('afterprint',()=>by('paper')?.remove());

/* ---------- クリック操作（追加分） ---------- */
document.addEventListener('click',e=>{
 const b=e.target.closest('button[data-go]');if(!b)return;
 const n=Number(b.dataset.i);
 switch(b.dataset.go){
  case 'photo':switchPhoto(b.closest('.gallery'),n);break;
  case 'split':setSplit(Number(b.dataset.v));break;
  case 'renovate':if(ui.open)ui.close();by('renew').scrollIntoView();break;
  case 'quiz':answers=[];question(0);break;
  case 'question':question(n);break;
  case 'answer':{const step=Number(b.dataset.step);answers[step]=n;if(step===quizQs.length-1)result();else question(step+1);break}
  case 'result':result();break;
  case 'share':copyHome(b.dataset.id);break;
  case 'print':printPlan();break;
 }
});

/* ---------- 起動（salon.js が homes.json を読み終えたら） ---------- */
function onHomesReady(){buildRenew();openLink()}
if(window.homesReady)onHomesReady();else document.addEventListener('homesready',onHomesReady,{once:true});
