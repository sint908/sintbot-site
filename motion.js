/* SintBot product interactions. GSAP is vendored separately under its standard license. */
(() => {
  "use strict";
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
  const gsap = window.gsap;
  // Counts for track.js (it passes on only the names it lists; nothing is sent when the visitor has opted out).
  const note = (name, data = {}) => document.dispatchEvent(new CustomEvent("sintbot:track", { detail: { name, data } }));
  // A quick sideways swipe on a window turns its scenes (phones and tablets; user 11-29). Vertical swipes still scroll the page, nothing
  // stops pinch zoom, and a swipe that starts in something that scrolls sideways (a code read-out) belongs to that.
  function swipe(el, turn, area) {
    let from = null;
    const sideways = node => { for (let at = node; at && at !== el; at = at.parentElement) if (at.scrollWidth > at.clientWidth + 1 && /auto|scroll/.test(getComputedStyle(at).overflowX)) return true; return false; };
    el.addEventListener("touchstart", event => { const t = event.touches[0]; from = event.touches.length === 1 && !sideways(event.target) ? { x: t.clientX, y: t.clientY, at: performance.now() } : null; }, { passive: true });
    el.addEventListener("touchend", event => {
      if (!from) return;
      const t = event.changedTouches[0], dx = t.clientX - from.x, dy = t.clientY - from.y, quick = performance.now() - from.at < 800; from = null;
      if (quick && Math.abs(dx) > 56 && Math.abs(dx) > Math.abs(dy) * 1.6) { turn(dx < 0 ? 1 : -1); note("swipe", { area, dir: dx < 0 ? "next" : "prev" }); }
    }, { passive: true });
    el.addEventListener("touchcancel", () => { from = null; }, { passive: true });
  }
  function showcase() {
    const list = document.querySelector('.showcase__tabs[role=tablist]');
    if (!list || list.dataset.motionBound) return;
    const host = list.closest('.showcase');
    const workspace = host.querySelector('.showcase__workspace');
    const tabs = [...list.querySelectorAll('[data-showcase-tab]')];
    const panels = [...host.querySelectorAll('[data-showcase-panel]')];
    const control = host.querySelector('.showcase__playback');
    if (!tabs.length || !panels.length) return;
    list.dataset.motionBound = 'true';
    let activeIndex = Math.max(0, tabs.findIndex(t => t.getAttribute('aria-selected') === 'true'));
    let indicator, scene, transition, clock, remaining = 10000, started = 0;
    const watched = new Set();
    let visible = false, hovered = false, focusPaused = false, stopped = false, leaving = false, hasEntered = false;
    // Phones: no measured height; the window is as tall as the scene so far (the composer stays in sight), and fit() eases it between scenes.
    const narrow = window.matchMedia('(max-width: 767px)');
    let fitting = null, wasNarrow = null;
    const progress = tabs.map(tab => {
      const el = document.createElement('span');
      el.className = 'showcase__progress'; el.setAttribute('aria-hidden', 'true'); tab.append(el); return el;
    });
    const parts = panels.flatMap(panel => [panel, ...panel.querySelectorAll('[data-at],[data-in],[data-out],[data-step],.gc-cursor')]);
    const typed = host.querySelector('.gc-typed');
    const minutes = value => {const s = Math.round(value); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2,'0')}`;};
    const stamp = (el,value) => {el.textContent = el.hasAttribute('data-secs') ? Math.round(value) : minutes(value);};
    if (gsap) {
      indicator = document.createElement('span'); indicator.className = 'showcase__indicator'; indicator.setAttribute('aria-hidden','true');
      list.prepend(indicator); document.documentElement.classList.add('motion-ready');
    }
    function place(instant = false) {
      if (!indicator) return;
      const tab = tabs[activeIndex];
      // The selected key is a real box that slides under the labels, so its rim, its corner and its short shadow all show.
      const target = { x: tab.offsetLeft, y: tab.offsetTop, width: tab.offsetWidth, height: tab.offsetHeight };
      gsap.killTweensOf(indicator);
      if (instant || reduced.matches) gsap.set(indicator,target);
      else gsap.to(indicator,{...target,duration:.52,ease:'expo.out'});
    }
    // Measure real content at its current width; automatic changes never shift the page.
    let measured = 0;
    function measure(force) {
      const css = getComputedStyle(workspace);
      const width = workspace.clientWidth - parseFloat(css.paddingLeft) - parseFloat(css.paddingRight);
      if (width <= 0 || (force !== true && width === measured && narrow.matches === wasNarrow)) return;
      measured = width; wasNarrow = narrow.matches;
      if (wasNarrow) { workspace.style.minHeight = ''; place(true); return; }
      const playing = !!scene && !transition;
      if (playing) clean();
      let height = 0;
      panels.forEach(panel => {
        const hidden = panel.hidden, style = panel.getAttribute('style');
        panel.hidden = false;
        Object.assign(panel.style,{position:'absolute',visibility:'hidden',width:`${width}px`,transform:'none'});
        height = Math.max(height,panel.offsetHeight);
        panel.hidden = hidden;
        if (style === null) panel.removeAttribute('style'); else panel.setAttribute('style',style);
      });
      workspace.style.minHeight = `${Math.ceil(height + parseFloat(css.paddingTop) + parseFloat(css.paddingBottom))}px`;
      if (playing) enter(panels[activeIndex]);
      place(true);
    }
    // From the height the window had to the height of the scene now in it, read every frame so a row that grows in meanwhile is followed.
    const padding = () => {const css = getComputedStyle(workspace); return parseFloat(css.paddingTop) + parseFloat(css.paddingBottom);};
    function fit(from, duration = .45) {
      fitting?.kill(); fitting = null;
      if (!gsap || reduced.matches || !narrow.matches) { workspace.style.height = ''; return; }
      const pad = padding(), panel = panels[activeIndex], p = {t:0};
      fitting = gsap.to(p,{t:1,duration,ease:'power2.out',
        onUpdate() {workspace.style.height = `${from + (panel.offsetHeight + pad - from) * p.t}px`;},
        onComplete() {workspace.style.height = ''; fitting = null;}});
    }
    function clean() {
      scene?.kill(); transition?.kill(); scene = transition = null; leaving = false;
      if (gsap) { gsap.killTweensOf(parts); gsap.set(parts,{clearProps:'opacity,visibility,transform,clipPath,display,height,padding,margin'}); }
      host.querySelectorAll('[data-step-state]').forEach(el => el.removeAttribute('data-step-state'));
      host.querySelectorAll('.gc-ghost').forEach(el => el.remove());
      host.querySelectorAll('[data-move-state]').forEach(el => el.removeAttribute('data-move-state'));
      host.querySelectorAll('[data-was]').forEach(el => el.classList.remove('is-selected'));
      host.querySelectorAll('[data-pick]').forEach(el => el.classList.add('is-selected'));
      host.querySelectorAll('[data-count]').forEach(el => stamp(el,el.dataset.count));
      if (typed) typed.textContent = '';
    }
    // One short play per panel, read from the markup: data-at grows a row in, data-step runs then
    // completes, data-gone folds a row away again, data-move posts the reply card again further down, data-type types the message into the composer first, data-pick is clicked by a cursor.
    // Without this layer every panel shows its finished state.
    function enter(panel) {
      if (!gsap || reduced.matches) return;
      scene?.kill();
      scene = gsap.timeline({defaults:{duration:.45,ease:'expo.out'}});
      const at = (el,name) => parseFloat(el.dataset[name]);
      const show = (el,time) => scene.call(() => {el.style.display = '';},null,time);
      const grow = (el,time) => {
        gsap.set(el,{display:'none'});
        show(el,time);
        scene.from(el,{height:0,paddingTop:0,paddingBottom:0,marginTop:0,marginBottom:0,opacity:0,immediateRender:false,clearProps:'height,padding,margin,opacity'},time);
      };
      panel.querySelectorAll('[data-at]:not([data-gone])').forEach(el => grow(el,at(el,'at')));
      // data-gone rows are there only while the work runs: grown in at data-at, folded away at data-gone.
      panel.querySelectorAll('[data-gone]').forEach(el => {
        const shut = {height:0,paddingTop:0,paddingBottom:0,marginTop:0,marginBottom:0,opacity:0};
        gsap.set(el,{display:'none'});
        scene.call(() => {el.style.display = el.tagName === 'DIV' ? 'block' : 'flex';},null,at(el,'at'));
        scene.from(el,{...shut,immediateRender:false,clearProps:'height,padding,margin,opacity'},at(el,'at'));
        scene.to(el,{...shut,duration:.32,ease:'power2.inOut'},at(el,'gone'));
        scene.set(el,{display:'none'},at(el,'gone') + .32);
      });
      panel.querySelectorAll('[data-step]').forEach(el => {
        el.dataset.stepState = 'run';
        grow(el,at(el,'step'));
        scene.call(() => {el.dataset.stepState = 'done';},null,at(el,'done'));
      });
      // data-move: the reply card is posted again under a later message. Feishu does this when a follow-up joins the task (the product's
      // cardPinned: a new card under the follow-up, the old one recalled); Slack keeps its card in place, so only the Chinese (Feishu) skin moves.
      // The new card grows in below while a copy of the old one folds away in its first place, on the same curve, so the thread keeps its
      // height: nothing above jumps, the follow-up glides up into the gap. The CSS orders the card after the follow-up once it has moved.
      panel.querySelectorAll('.gc-ghost').forEach(el => el.remove());
      panel.querySelectorAll('[data-move]').forEach(el => {
        el.dataset.moveState = 'before';
        if (!document.documentElement.lang.startsWith('zh')) return;
        const time = at(el,'move'), fold = {duration:.55,ease:'power2.inOut'};
        scene.call(() => {
          const ghost = el.cloneNode(true);
          ghost.classList.add('gc-ghost'); ghost.setAttribute('aria-hidden','true'); ghost.removeAttribute('data-move');
          el.before(ghost); el.dataset.moveState = 'after';
          // A slow frame can fire this late; start the fold just as far in as the scene already is, so the two heights stay in step.
          const late = Math.max(0,scene.time() - time);
          gsap.to(ghost,{height:0,paddingTop:0,paddingBottom:0,...fold,onComplete:() => ghost.remove()}).time(late);
          gsap.to(ghost,{opacity:0,duration:.22,ease:'power1.in'}).time(late);
        },null,time);
        scene.from(el,{height:0,paddingTop:0,paddingBottom:0,...fold,immediateRender:false,clearProps:'height,padding'},time + .001);
        scene.from(el,{opacity:0,y:10,duration:.45,ease:'power2.out',immediateRender:false,clearProps:'opacity,transform'},time + .2);
      });
      panel.querySelectorAll('[data-in]').forEach(el => {
        gsap.set(el,{display:'none'});
        show(el,at(el,'in'));
        scene.from(el,{opacity:0,duration:.3,immediateRender:false,clearProps:'opacity'},at(el,'in'));
      });
      panel.querySelectorAll('[data-out]').forEach(el => {
        gsap.set(el,{display:'flex'});
        scene.set(el,{display:'none'},at(el,'out'));
      });
      // data-type-lang: typed only in that skin. In the Feishu skin the composer is 程心's (her messages are the blue ones), so 罗辑's follow-up just arrives.
      if (typed) panel.querySelectorAll('[data-type]').forEach(el => {
        const only = el.dataset.typeLang;
        if (only && !document.documentElement.lang.startsWith(only)) return;
        const text = el.querySelector('.gc-msg__text').textContent.trim();
        const duration = at(el,'type'), sent = at(el,'at'), count = {n:0}, box = typed.parentElement;
        scene.to(count,{n:text.length,duration,ease:'none',onUpdate() {
          typed.textContent = text.slice(0,Math.round(count.n)); box.scrollLeft = box.scrollWidth;
        }},sent - duration - .3);
        scene.call(() => {typed.textContent = '';},null,sent);
      });
      panel.querySelectorAll('[data-count]').forEach(el => {
        const clock = {s:0}, from = at(el,'countFrom');
        const write = () => stamp(el,clock.s);
        write(); scene.to(clock,{s:at(el,'count'),duration:at(el,'countTo') - from,ease:'none',onUpdate:write},from);
      });
      const pick = panel.querySelector('[data-pick]'), was = panel.querySelector('[data-was]'), cursor = panel.querySelector('.gc-cursor');
      if (pick && was && cursor) {
        const time = at(pick,'pick');
        const spot = axis => {
          let value = 0;
          for (let el = pick; el && el !== panel; el = el.offsetParent) value += axis === 'x' ? el.offsetLeft : el.offsetTop;
          return value + (axis === 'x' ? pick.offsetWidth * .6 : pick.offsetHeight * .58);
        };
        pick.classList.remove('is-selected'); was.classList.add('is-selected');
        scene.fromTo(cursor,{x:() => spot('x') + 150,y:() => spot('y') + 90,autoAlpha:0},{x:() => spot('x'),y:() => spot('y'),autoAlpha:1,duration:.8,immediateRender:false},time - 1);
        scene.to(cursor,{scale:.82,duration:.09,ease:'power1.inOut',yoyo:true,repeat:1,transformOrigin:'0 0'},time - .09);
        scene.call(() => {was.classList.remove('is-selected'); pick.classList.add('is-selected');},null,time);
        scene.to(cursor,{autoAlpha:0,duration:.3,ease:'power1.in'},time + .8);
      }
      if (!visible || document.hidden) scene.pause();
    }
    function stopClock() {
      if (clock) { clearTimeout(clock); clock = null; remaining = Math.max(0,remaining-(performance.now()-started)); }
      if (gsap) gsap.killTweensOf(progress);
    }
    function resetClock() {
      stopClock(); remaining = Number(panels[activeIndex].dataset.duration) || 8000;
      progress.forEach(el => el.style.transform = 'scaleX(0)');
    }
    function sync() {
      stopClock();
      const blocked = !visible || document.hidden || hovered || focusPaused || stopped || reduced.matches || !gsap || leaving;
      host.dataset.autoplay = blocked ? 'paused' : 'playing';
      if (control) {
        control.hidden = !gsap;
        control.dataset.paused = String(stopped || reduced.matches);
        control.disabled = reduced.matches;
        const label = control.querySelector(stopped || reduced.matches ? '[data-i18n="demo.play"]' : '[data-i18n="demo.pause"]')?.textContent;
        control.setAttribute('aria-label',label || 'Pause slideshow'); control.title = label || '';
      }
      host.dataset.scenePaused = String(!visible || document.hidden || stopped);
      if (!visible || document.hidden || stopped) scene?.pause(); else scene?.resume();
      if (blocked) return;
      started = performance.now();
      gsap.to(progress[activeIndex],{scaleX:1,duration:remaining/1000,ease:'none'});
      clock = setTimeout(() => {
        clock=null; remaining=0;
        const done = tabs[activeIndex].dataset.showcaseTab;
        if (!watched.has(done)) { watched.add(done); note("demo-watched", { tab: done }); }
        select((activeIndex+1)%tabs.length);
      },remaining);
    }
    function select(index, focus = false) {
      if (index === activeIndex) { if (focus) tabs[index].focus({preventScroll:true}); return; }
      stopClock();
      const previous = panels.find(panel => !panel.hidden);
      // Phones: hold the window at its height (clean() shows the old scene finished), draw it back below, then fit() lets the new scene grow.
      const from = narrow.matches && gsap && !reduced.matches ? workspace.offsetHeight : 0;
      fitting?.kill(); fitting = null;
      if (from) workspace.style.height = `${from}px`;
      clean();
      activeIndex = index;
      tabs.forEach((tab,i) => {
        tab.setAttribute('aria-selected',String(i===index)); tab.tabIndex = i===index ? 0 : -1; tab.classList.toggle('is-active',i===index);
      });
      place();
      if (focus) tabs[index].focus({preventScroll:true});
      resetClock();
      const show = () => {
        leaving = false; transition = null;
        panels.forEach((panel,i) => {panel.hidden=i!==index; panel.classList.toggle('is-active',i===index);});
        if (gsap && previous) gsap.set(previous,{clearProps:'opacity,visibility,transform'});
        enter(panels[index]); sync();
        if (from) fit(workspace.offsetHeight,.3);
      };
      if (previous && gsap && !reduced.matches && visible) {
        leaving = true;
        // On a phone the window draws back first: the thread shrinks to nothing above the composer, the old scene sliding up under the
        // header and fading at the end, and the next scene grows in from there. Elsewhere the window keeps its measured height and only fades.
        transition = from
          ? gsap.timeline({onComplete:show})
            .to(workspace,{height:padding(),duration:.5,ease:'power2.inOut'},0)
            .to(previous,{autoAlpha:0,duration:.22,ease:'power1.in'},.28)
          : gsap.to(previous,{autoAlpha:0,duration:.22,ease:'power1.in',onComplete:show});
      } else show();
    }
    tabs.forEach((tab,index) => tab.addEventListener('click',() => select(index)));
    list.addEventListener('keydown',event => {
      const index=tabs.indexOf(document.activeElement); if(index<0)return;
      const next = event.key==='ArrowRight'?(index+1)%tabs.length:event.key==='ArrowLeft'?(index+tabs.length-1)%tabs.length:event.key==='Home'?0:event.key==='End'?tabs.length-1:undefined;
      if(next===undefined)return; event.preventDefault(); focusPaused=true; select(next,true); sync();
    });
    control?.addEventListener('click',() => {stopped=!stopped; if(!stopped)focusPaused=false; sync();});
    swipe(workspace, step => select((activeIndex+step+tabs.length)%tabs.length), "demo");
    host.addEventListener('pointerenter',event => {if(event.pointerType==='mouse'){hovered=true;sync();}});
    host.addEventListener('pointerleave',event => {if(event.pointerType==='mouse'){hovered=false;sync();}});
    host.addEventListener('pointerdown',() => {focusPaused=false;sync();});
    host.addEventListener('focusin',event => {if(event.target.matches(':focus-visible')){focusPaused=true;sync();}});
    host.addEventListener('focusout',() => queueMicrotask(() => {if(!host.contains(document.activeElement)){focusPaused=false;sync();}}));
    function settle() {
      tabs.forEach((tab,i) => tab.append(progress[i]));
      fitting?.kill(); fitting = null; workspace.style.height = '';
      clean(); panels.forEach((panel,i) => {panel.hidden=i!==activeIndex;panel.classList.toggle('is-active',i===activeIndex);});
      measure(true); resetClock(); sync();
      if (hasEntered && (visible || narrow.matches)) enter(panels[activeIndex]);
    }
    document.addEventListener('sintbot:languagechange',settle);
    reduced.addEventListener('change',settle);
    document.addEventListener('visibilitychange',sync);
    window.addEventListener('pagehide',() => {stopClock();clean();});
    window.addEventListener('pageshow',sync);
    const observer = window.IntersectionObserver && new IntersectionObserver(entries => {
      visible=entries[0].isIntersecting && entries[0].intersectionRatio >= .2;
      if(visible&&!hasEntered){hasEntered=true;enter(panels[activeIndex]);}
      sync();
    },{threshold:.2});
    if(observer)observer.observe(host.querySelector('.showcase__window'));
    else visible=true;
    if(window.ResizeObserver)new ResizeObserver(measure).observe(workspace);
    window.addEventListener('resize',measure);
    document.fonts?.ready.then(() => measure(true));
    // On phones the first scene is set at its opening line straight away (paused until the window is in view), so the window starts short
    // with the composer in sight, instead of at the finished height and dropping when the scene starts.
    if (gsap && !reduced.matches && narrow.matches && !hasEntered) { hasEntered = true; enter(panels[activeIndex]); }
    narrow.addEventListener('change',() => measure(true));
    measure(); resetClock(); sync();
  }

  function entrance() {
    const windowEl = document.querySelector(".showcase__window");
    if (!windowEl || !gsap) return;
    const ScrollTrigger = window.ScrollTrigger;
    if (ScrollTrigger) gsap.registerPlugin(ScrollTrigger);
    const media = gsap.matchMedia();
    media.add({
      desktop: "(min-width: 768px) and (prefers-reduced-motion: no-preference)",
      mobile: "(max-width: 767px) and (prefers-reduced-motion: no-preference)",
    }, context => {
      if (ScrollTrigger) {
        const host = windowEl.parentElement;
        gsap.set(host, { perspective: 1200 });
        gsap.set(windowEl, { transformOrigin: "center top" });
        const desktop = context.conditions.desktop;
        const trigger = {
          start: 0,
          end: () => Math.max(320, host.getBoundingClientRect().top + window.scrollY - window.innerHeight * 0.2),
          scrub: 0.5,
          invalidateOnRefresh: true,
        };
        gsap.fromTo(windowEl, { y: desktop ? 40 : 18, rotationX: desktop ? 26 : 12, scale: desktop ? 0.84 : 0.94 }, {
          y: 0, rotationX: 0, scale: 1, ease: "none",
          scrollTrigger: trigger,
        });
        const tabs = host.querySelector(".showcase__tabs");
        if (tabs) gsap.fromTo(tabs, { y: desktop ? 22 : 10 }, { y: 0, ease: "none", scrollTrigger: { ...trigger } });
        document.fonts?.ready.then(() => ScrollTrigger.refresh());
      } else if (windowEl.getBoundingClientRect().bottom >= 0) {
        gsap.fromTo(windowEl, { y: 18, opacity: 0.75, scale: 0.98 }, {
          y: 0, opacity: 1, scale: 1, duration: 0.9, delay: 0.18,
          ease: "power3.out", clearProps: "opacity,transform",
        });
      }
    });
  }

  function navigation() {
    const nav = document.querySelector(".nav");
    const hero = document.querySelector(".hero");
    if (!nav || !hero) return;
    let queued = false;
    const update = () => {
      queued = false;
      const navRect = nav.getBoundingClientRect();
      // Kept for older rules: the page is light from the top now, so the styles no longer depend on this class.
      nav.classList.toggle("on-light", hero.getBoundingClientRect().bottom <= navRect.bottom + 24);
      // The header is a plain row at the top of the page and takes its paper face once the page has moved.
      nav.classList.toggle("is-scrolled", window.scrollY > 12);
    };
    const schedule = () => {
      if (queued) return;
      queued = true;
      requestAnimationFrame(update);
    };
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule, { passive: true });
    if (window.ResizeObserver) new ResizeObserver(schedule).observe(hero);
    update();
  }


  // The reference's word masks and stagger, adapted to real bilingual text.
  // Default HTML remains visible. Every animation has a bounded final-state fallback.
  function heroEntrance() {
    const title = document.querySelector(".hero__title");
    if (!title || !Element.prototype.animate) return;
    let animations = [], fallback, generation = 0;
    const finish = () => {
      clearTimeout(fallback);
      animations.forEach(animation => animation.cancel());
      animations = [];
    };
    function enter() {
      finish();
      const run = ++generation;
      title.removeAttribute("aria-label");
      // The words are always wrapped, so the optical edge below holds with reduced motion or after a reload further down the page; only the movement is skipped.
      const moving = !reduced.matches && scrollY <= 80;
      const nodes = [];
      const walk = document.createTreeWalker(title, NodeFilter.SHOW_TEXT);
      while (walk.nextNode()) nodes.push(walk.currentNode);
      // A locale update replaces the title markup. Never wrap already decorated text twice.
      if (title.querySelector(".hero-word")) return;
      title.setAttribute("aria-label", title.innerText);
      let index = 0;
      nodes.forEach(node => {
        const words = /^zh/.test(document.documentElement.lang) && typeof Intl.Segmenter === "function"
          ? [...new Intl.Segmenter("zh", { granularity: "word" }).segment(node.data)].map(item => item.segment)
          : node.data.match(/\S+|\s+/g) || [];
        const fragment = document.createDocumentFragment();
        words.forEach(word => {
          if (!word.trim()) { fragment.append(document.createTextNode(word)); return; }
          const mask = document.createElement("span");
          const inner = document.createElement("span");
          mask.className = "hero-word";
          mask.setAttribute("aria-hidden", "true");
          inner.className = "hero-word__inner";
          inner.textContent = word;
          mask.append(inner);
          fragment.append(mask);
          const delay = 130 + Math.min(index++ * 42, 420);
          if (moving) animations.push(inner.animate([
            { transform: "translateY(112%) rotate(7deg)" },
            { transform: "translateY(0) rotate(0)" },
          ], { duration: 950, delay, easing: "cubic-bezier(.16,1,.3,1)", fill: "both" }));
        });
        node.replaceWith(fragment);
      });
      // The spark from the mark follows the words in: a quarter turn that settles, fast out and slow to stop, no bounce.
      const spark = title.querySelector(".hero__spark");
      if (spark && moving) animations.push(spark.animate([
        { transform: "scale(0) rotate(-90deg)", opacity: 0 },
        { transform: "scale(1) rotate(0)", opacity: 1 },
      ], { duration: 1000, delay: 330 + Math.min(index * 42, 420), easing: "cubic-bezier(.16,1,.3,1)", fill: "both" }));
      // Optical left edge: every line of the headline starts on the same edge, whatever the side bearing of its first letter
      // (an "i" sits further in than a "y"). Measured once the brand font has loaded; Latin text only.
      if (!/^zh/.test(document.documentElement.lang)) (document.fonts?.ready || Promise.resolve()).then(() => {
        if (run !== generation) return;
        const style = getComputedStyle(title), size = parseFloat(style.fontSize);
        // The bearing is read from pixels: the letter is drawn once at a fixed size and the first inked column is found.
        // (measureText's bounding box would do, but Safari reports it differently and the edge was left unaligned there.)
        const canvas = document.createElement("canvas"), unit = 300, pad = 60;
        canvas.width = unit + pad * 2; canvas.height = Math.ceil(unit * 1.5);
        const context = canvas.getContext("2d", { willReadFrequently: true });
        if (!context || !size) return;
        const bearingOf = letter => {
          context.clearRect(0, 0, canvas.width, canvas.height);
          context.font = `${style.fontWeight} ${unit}px ${style.fontFamily}`; context.textBaseline = "alphabetic"; context.fillStyle = "#000";
          context.fillText(letter, pad, unit);
          const data = context.getImageData(0, 0, canvas.width, canvas.height).data;
          for (let x = 0; x < canvas.width; x++) for (let y = 0; y < canvas.height; y++) if (data[(y * canvas.width + x) * 4 + 3] > 96) return (x - pad) / unit;
          return 0;
        };
        title.querySelectorAll(".hero-word").forEach(word => {
          const before = word.previousSibling;
          if (before && before.nodeName !== "BR") return;
          const first = style.textTransform === "lowercase" ? word.textContent[0].toLowerCase() : word.textContent[0];
          const bearing = bearingOf(first);
          if (bearing > 0 && bearing < 0.12) word.style.marginLeft = `${(-0.04 - bearing).toFixed(3)}em`;
        });
      });
      if (!moving) return;
      [[".hero__eyebrow", 80], [".hero__lede", 430], [".hero__ctas .btn:first-child", 530], [".hero__ctas .btn:last-child", 600]].forEach(([selector, delay]) => {
        const el = document.querySelector(".hero " + selector);
        if (el) animations.push(el.animate([
          { opacity: 0, transform: "translateY(12px)" },
          { opacity: 1, transform: "translateY(0)" },
        ], { duration: 800, delay, easing: "cubic-bezier(.16,1,.3,1)", fill: "both" }));
      });
      Promise.all(animations.map(a => a.finished.catch(() => {}))).then(() => {
        if (run === generation) finish();
      });
      fallback = setTimeout(finish, 2400);
    }
    document.addEventListener("sintbot:languagechange", enter);
    reduced.addEventListener("change", finish);
    window.addEventListener("pagehide", finish);
    enter();
  }

  // Use cases: the job picked on the left decides which conversation the window shows.
  function roles() {
    const host = document.querySelector(".roles");
    if (!host) return;
    const tabs = [...host.querySelectorAll("[data-role]")], panels = [...host.querySelectorAll("[data-role-panel]")];
    let current = Math.max(0, tabs.findIndex(tab => tab.classList.contains("is-active")));
    const pick = index => {
      current = index;
      tabs.forEach((tab,n) => { tab.classList.toggle("is-active",n === index); tab.setAttribute("aria-selected",String(n === index)); tab.tabIndex = n === index ? 0 : -1; });
      panels.forEach((panel,n) => panel.classList.toggle("is-active",n === index));
    };
    tabs.forEach((tab,index) => {
      tab.addEventListener("click",() => pick(index));
      tab.addEventListener("keydown",event => {
        const move = ["ArrowDown","ArrowRight"].includes(event.key) ? 1 : ["ArrowUp","ArrowLeft"].includes(event.key) ? -1 : 0;
        if (!move) return;
        event.preventDefault();
        const next = (index + move + tabs.length) % tabs.length;
        pick(next); tabs[next].focus();
      });
    });
    const stage = host.querySelector(".roles__stage");
    if (stage) swipe(stage, step => pick((current + step + tabs.length) % tabs.length), "uses");
  }

  // Fallback for the dot field without WebGL: the pointer moves the mask of the lit CSS layer.
  function pointerField(cta) {
    if (!window.matchMedia("(hover: hover) and (pointer: fine)").matches) return;
    let frame = 0, x = 0, y = 0;
    const place = () => {
      frame = 0;
      const box = cta.getBoundingClientRect(), field = getComputedStyle(cta, "::before");
      const width = parseFloat(field.width), left = box.right - parseFloat(field.right) - width, top = box.top + parseFloat(field.top);
      cta.style.setProperty("--gx", `${Math.round(x - left)}px`); cta.style.setProperty("--gy", `${Math.round(y - top)}px`);
    };
    cta.addEventListener("pointermove", event => {
      x = event.clientX; y = event.clientY; cta.classList.add("is-live");
      if (!frame) frame = requestAnimationFrame(place);
    });
    cta.addEventListener("pointerleave", () => {
      cta.classList.remove("is-live"); cta.style.removeProperty("--gx"); cta.style.removeProperty("--gy");
    });
  }

  // The dot field of the closing panel as one fragment shader on a small canvas, drawn as a perforated plate (like an old speaker grille):
  // the guideline grid (9px pitch, 2.2px holes, whole holes only, centred so the margins match), each hole with the plate's thickness
  // shading its upper edge and a hairline of light on its lower lip, as the light comes from above. Light comes through the holes from
  // behind, from three things: the pointer (followed with a little lag), a slow slanted band when the panel is left alone, and a ring that
  // spreads from a press. Holes never change size; only the light behind them does. Cost: one triangle and a few uniforms; a frame is drawn only when one of those values has changed,
  // and between two bands, with no pointer, nothing runs at all. Returns false where WebGL is missing, so the CSS layers stay.
  function dotField(cta) {
    const mount = document.createElement("span"), canvas = document.createElement("canvas");
    let gl = null;
    try { gl = canvas.getContext("webgl", { alpha: true, premultipliedAlpha: true, antialias: false, depth: false, stencil: false, powerPreference: "low-power" }); } catch (error) {}
    if (!gl) return false;
    const compile = (type, source) => { const shader = gl.createShader(type); gl.shaderSource(shader, source); gl.compileShader(shader); return gl.getShaderParameter(shader, gl.COMPILE_STATUS) ? shader : null; };
    const vertex = compile(gl.VERTEX_SHADER, "attribute vec2 a;void main(){gl_Position=vec4(a,0.,1.);}");
    const fragment = compile(gl.FRAGMENT_SHADER, `
#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
uniform vec3 view;    // field width and height in CSS pixels, device pixel ratio
uniform vec3 pointer; // position in CSS pixels, strength
uniform vec2 band;    // position along the slanted axis, strength
uniform vec4 ring;    // centre, radius, strength
const float PITCH = 9.;
const float R = 2.2;
float disc(vec2 d, float r, float aa) { return 1. - smoothstep(r - aa, r + aa, length(d)); }
void main() {
  vec2 p = vec2(gl_FragCoord.x, view.y * view.z - gl_FragCoord.y) / view.z;
  // Whole holes only, the grid centred in the field.
  vec2 n = floor(view.xy / PITCH), o = (view.xy - n * PITCH) * .5, cell = floor((p - o) / PITCH);
  if (cell.x < 0. || cell.y < 0. || cell.x >= n.x || cell.y >= n.y) { gl_FragColor = vec4(0.); return; }
  vec2 c = (cell + .5) * PITCH + o, d = p - c;
  float aa = .6 / view.z;
  float hole = disc(d, R, aa);
  float shade = hole * (1. - disc(d - vec2(0., 1.), R, aa));                // the upper edge of the opening, in the plate's shadow
  float lip = disc(d - vec2(0., .55), R + .2, aa) * (1. - hole);            // the lower lip catches the light from above
  float lp = smoothstep(170., 0., distance(c, pointer.xy)); lp = lp * lp * pointer.z;
  float lb = smoothstep(130., 0., abs(c.x + c.y * .45 - band.x)); lb = lb * lb * .5 * band.y;
  float lr = smoothstep(24., 0., abs(distance(c, ring.xy) - ring.z)) * ring.w;
  // The spark of the mark, stencilled into the grille (spark system, user 11-27 23:37): holes inside it have a faint steady light behind them.
  // Straight sides at 1:2 as in the mark: inside when below either edge of the quarter, |y| <= r - 2|x| or |y| <= (r - |x|) / 2.
  vec2 s = abs(c - view.xy * .5); float sr = min(view.x, view.y) * .4;
  float star = step(0., max(sr - 2. * s.x - s.y, (sr - s.x) * .5 - s.y));
  float light = clamp(max(max(lp, lb), lr) + star * (.34 + .4 * lb), 0., 1.);
  vec3 floorTone = mix(vec3(.1725, .1725, .1843), vec3(.8, .8, .81), light) * (1. - .7 * shade / max(hole, .001));
  gl_FragColor = vec4(floorTone * hole + vec3(.11 * lip), hole + .11 * lip);
}`);
    const program = gl.createProgram();
    if (!vertex || !fragment) return false;
    gl.attachShader(program, vertex); gl.attachShader(program, fragment); gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return false;
    gl.useProgram(program);
    // One triangle that covers the whole view.
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const corner = gl.getAttribLocation(program, "a");
    gl.enableVertexAttribArray(corner); gl.vertexAttribPointer(corner, 2, gl.FLOAT, false, 0, 0);
    const uniform = name => gl.getUniformLocation(program, name);
    const uView = uniform("view"), uPointer = uniform("pointer"), uBand = uniform("band"), uRing = uniform("ring");
    gl.clearColor(0, 0, 0, 0);
    mount.className = "cta__field"; mount.setAttribute("aria-hidden", "true"); mount.append(canvas); cta.append(mount);

    const CYCLE = 9000, CROSS = .55, PRESS = 900, start = performance.now();
    let width = 0, height = 0, ratio = 1, running = false, frame = 0, timer = 0, last = 0, dirty = true, shown = false, lost = false;
    let live = false, entered = false, cx = 0, cy = 0, tx = 0, ty = 0, x = 0, y = 0, glow = 0, rx = 0, ry = 0, pressed = -1e9;
    let drawn = [];
    const size = () => {
      const box = mount.getBoundingClientRect();
      ratio = Math.min(window.devicePixelRatio || 1, 3);
      const w = Math.round(box.width * ratio), h = Math.round(box.height * ratio);
      if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
      width = w / ratio; height = h / ratio;
      gl.viewport(0, 0, w, h); dirty = true; wake();
    };
    const tick = now => {
      frame = 0;
      if (!running || lost) return;
      const step = Math.min(64, last ? now - last : 16); last = now;
      if (live) {
        const box = mount.getBoundingClientRect(); tx = cx - box.left; ty = cy - box.top;
        if (!entered) { entered = true; x = tx; y = ty; }
      }
      const follow = 1 - Math.exp(-step / 80); x += (tx - x) * follow; y += (ty - y) * follow;
      const target = live ? 1 : 0; glow += (target - glow) * (1 - Math.exp(-step / 220));
      if (Math.abs(target - glow) < .003) glow = target;
      const phase = ((now - start) % CYCLE) / CYCLE, age = (now - pressed) / PRESS;
      const crossing = phase < CROSS && glow < 1, ringing = age < 1;
      const values = [width, height, ratio, x, y, glow,
        crossing ? -130 + (width + height * .45 + 260) * (phase / CROSS) : -1e4, 1 - glow,
        rx, ry, ringing ? 320 * (1 - (1 - age) * (1 - age)) : 0, ringing ? (1 - age) * .9 : 0];
      if (width > 0 && (dirty || values.some((value, index) => Math.abs(value - drawn[index]) > .004))) {
        gl.uniform3f(uView, values[0], values[1], values[2]); gl.uniform3f(uPointer, values[3], values[4], values[5]);
        gl.uniform2f(uBand, values[6], values[7]); gl.uniform4f(uRing, values[8], values[9], values[10], values[11]);
        gl.clear(gl.COLOR_BUFFER_BIT); gl.drawArrays(gl.TRIANGLES, 0, 3);
        drawn = values; dirty = false;
        if (!shown) { shown = true; cta.classList.add("has-gl"); }
      }
      // Something is still moving: next frame. Otherwise sleep until the next band; the pointer wakes it.
      const settled = Math.abs(tx - x) < .05 && Math.abs(ty - y) < .05 && glow === target;
      if (crossing || ringing || !settled) frame = requestAnimationFrame(tick);
      else if (!live) { last = 0; timer = setTimeout(wake, Math.max(16, (1 - phase) * CYCLE)); }
      else last = 0;
    };
    function wake() {
      if (!running || lost || frame) return;
      clearTimeout(timer); frame = requestAnimationFrame(tick);
    }
    const stop = () => { cancelAnimationFrame(frame); clearTimeout(timer); frame = 0; last = 0; };
    cta.addEventListener("pointermove", event => { cx = event.clientX; cy = event.clientY; live = true; wake(); });
    cta.addEventListener("pointerleave", () => { live = false; entered = false; wake(); });
    cta.addEventListener("pointerdown", event => {
      const box = mount.getBoundingClientRect(); rx = event.clientX - box.left; ry = event.clientY - box.top; pressed = performance.now(); wake();
    });
    // A lost context hands the field back to the CSS layers.
    canvas.addEventListener("webglcontextlost", event => { event.preventDefault(); lost = true; stop(); cta.classList.remove("has-gl"); mount.remove(); });
    if (window.ResizeObserver) new ResizeObserver(size).observe(mount);
    window.addEventListener("resize", size, { passive: true });
    let wanted = false;
    const play = on => {
      wanted = on; const next = on && !document.hidden;
      if (next === running) return;
      running = next;
      if (running) { dirty = true; wake(); } else stop();
    };
    document.addEventListener("visibilitychange", () => play(wanted));
    size();
    return { play };
  }

  // The flow field (flow.js) as the ground of the whole page: one canvas fixed behind everything, dust in the ink colour, a few of the points
  // drawn as the spark of the mark. It opens on the sites of the still spark texture of the hero, which it replaces, then comes apart and keeps
  // flowing. Scrolling moves the view through the field, more slowly than the page, and blows on the dust; the pointer stirs it and, held down,
  // gathers it. At the top it keeps clear of the hero text; further down it is an even, quiet ground between the plates.
  // The still texture stays wherever this cannot run.
  function pageFlow(hero) {
    const asked = new URLSearchParams(location.search).get("flow");
    if (!window.sbFlow || asked === "off") return;
    // Phones too (user 11-29): there the text fills the width, so the dust is an even, quiet ground from the top instead of keeping to one side.
    const narrow = !window.matchMedia("(min-width: 768px)").matches;
    const mount = document.createElement("span"), canvas = document.createElement("canvas");
    mount.className = "page-flow"; mount.setAttribute("aria-hidden", "true"); mount.append(canvas); document.body.prepend(mount);
    // Where the still sparks are: a 96 × 48 tile with two sparks (three quarters of that on phones), laid 12px and 6px in from the corner of
    // the texture's box (see .hero::before; on phones the box is the full width and 440px tall), nearest its middle first.
    // Only when the page opens at its top; opened further down, the dust simply starts anywhere.
    const box = mount.getBoundingClientRect(), tile = narrow ? .75 : 1;
    const wide = narrow ? box.width : Math.min(box.width * .64, 920), tall = narrow ? 440 : Math.min(window.innerHeight * .86, 760), left = box.width - wide;
    const sites = [], cx = left + wide * .62, cy = tall * .46;
    if (scrollY < 40) for (let row = 0, y = 6 + 12 * tile; y < box.height; row += 1, y += 24 * tile) {
      for (let x = left + 12 + (row % 2 ? 72 : 24) * tile - 96 * tile * Math.ceil(left / (96 * tile) + 1); x < box.width; x += 96 * tile) if (x > 0) sites.push([x, y]);
    }
    sites.sort((a, b) => Math.hypot(a[0] - cx, a[1] - cy) - Math.hypot(b[0] - cx, b[1] - cy));
    // 590,000 points where the graphics chip is clearly strong (a million takes an M4 14 ms a frame, too close to the 16.7 it has), 65,536 on
    // Intel's built-in graphics and on touch screens (the 2018 Intel MacBook Pro is taken as the weakest laptop: 6 ms a frame at this size),
    // 262,144 otherwise;
    // the field drops a step by itself if frames come late.
    let side = 512;
    try {
      const probe = document.createElement("canvas").getContext("webgl2"), info = probe?.getExtension("WEBGL_debug_renderer_info");
      const chip = info ? String(probe.getParameter(info.UNMASKED_RENDERER_WEBGL)) : "";
      if (/Apple M\d|RTX|Radeon RX|Arc\(TM\)/.test(chip)) side = 768;
      else if (/Intel/.test(chip)) side = 256;
      probe?.getExtension("WEBGL_lose_context")?.loseContext();
    } catch (error) {}
    if (narrow || window.matchMedia("(pointer: coarse)").matches) side = 256;
    if (/^(256|512|768|1024)$/.test(asked || "")) side = Number(asked);
    // Sparks are drawn in CSS pixels, so on a phone the same spark takes a far larger share of the screen: there they are drawn smaller (user 11-29 12:00; .75 since the sparks themselves were made smaller at 18:03, .6 left them hard to see).
    const field = window.sbFlow.create(canvas, { mode: "dust", side, sites, even: narrow, spark: narrow ? .75 : 1,
      onShow: () => { hero.classList.add("has-flow"); note("flow", { state: "on", points: Number(canvas.dataset.points) || side * side }); },
      onLighter: points => note("flow-drop", { points }),
      onFail: why => { hero.classList.remove("has-flow"); mount.remove(); note("flow-fallback", { reason: why || "" }); } });
    if (!field) { mount.remove(); note("flow", { state: "off", reason: String(window.sbFlow.why || "").slice(0, 60) }); return; }
    const tint = () => { const parts = getComputedStyle(mount).color.match(/[\d.]+/g) || [18, 18, 20]; field.ink(parts[0] / 255, parts[1] / 255, parts[2] / 255); };
    // The dust stays faint behind the hero text: tell the field where the text column ends, and how far the page has to move before the hero
    // text has gone (from there on the dust is the same everywhere); again when the layout changes.
    const text = hero.querySelector(".hero__lede"), keys = hero.querySelector(".hero__ctas");
    let turn = 600;
    const scrolled = () => field.scroll(scrollY, scrollY / Math.max(1, document.documentElement.scrollHeight - innerHeight), turn);
    const laid = () => {
      if (text && innerWidth) field.clear(text.getBoundingClientRect().right / innerWidth);
      if (keys) turn = Math.max(200, (keys.getBoundingClientRect().bottom + scrollY) * .8);
      scrolled();
    };
    laid(); if (window.ResizeObserver) new ResizeObserver(laid).observe(hero);
    tint(); new MutationObserver(tint).observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme", "class"] });
    window.addEventListener("scroll", scrolled, { passive: true });
    // Mouse and pen: the pointer stirs, and held down (the left button) it gathers the dust (user 11-29 18:17, as the reference does).
    // A pen that lifts is gone; a mouse that stops is still there.
    const finger = event => event.pointerType === "touch";
    let gathered = false;
    const first = input => { if (!gathered) { gathered = true; note("flow-gather", { input }); } };
    window.addEventListener("pointermove", event => { if (!finger(event)) field.move(event.clientX, event.clientY); }, { passive: true });
    document.documentElement.addEventListener("pointerleave", event => { if (!finger(event)) field.leave(); });
    const lifted = event => { if (finger(event)) return; field.release(); if (event.pointerType === "pen") field.leave(); };
    window.addEventListener("pointerup", lifted, { passive: true }); window.addEventListener("pointercancel", lifted, { passive: true });
    window.addEventListener("pointerdown", event => { if (!finger(event) && event.button === 0) { field.press(event.clientX, event.clientY); first(event.pointerType); } }, { passive: true });
    // A finger (user 11-29: the touch feel on phones). Pointer events stop at the first pan, touch events keep coming while the page scrolls
    // under it, so the finger draws the dust along all the way through a swipe, and gathers it while it is down. A lifted finger is gone.
    window.addEventListener("touchstart", event => {
      const t = event.touches[0];
      if (event.touches.length !== 1) { field.release(); return; }
      field.press(t.clientX, t.clientY); first("touch");
    }, { passive: true });
    window.addEventListener("touchmove", event => { const t = event.touches[0]; if (t) field.move(t.clientX, t.clientY); }, { passive: true });
    const lift = event => { if (!event.touches.length) field.leave(); };
    window.addEventListener("touchend", lift, { passive: true }); window.addEventListener("touchcancel", lift, { passive: true });
    field.play(true);
  }

  // The homepage is something to play with (user 11-29 18:19): with a mouse, a drag with the left button moves the dust instead of selecting
  // text, and the right button opens no menu. Commands and fields can still be selected and copied, and links keep their menu (open in a
  // new tab, copy the address). Touch screens are left as they are.
  function quiet() {
    if (!window.matchMedia("(hover: hover) and (pointer: fine)").matches) return;
    const style = document.createElement("style");
    style.textContent = "body{-webkit-user-select:none;user-select:none}pre,code,input,textarea,[contenteditable]{-webkit-user-select:text;user-select:text}a,img{-webkit-user-drag:none}";
    document.head.append(style);
    document.addEventListener("contextmenu", event => { if (!event.target.closest?.("a[href],pre,code,input,textarea")) event.preventDefault(); });
    document.addEventListener("dragstart", event => { if (!event.target.closest?.("input,textarea")) event.preventDefault(); });
  }

  // Brand details. All of it is enhancement: without it the rules, the dot field and the wordmark are simply there.
  function details() {
    const root = document.documentElement;
    if (reduced.matches) { if (document.querySelector(".hero")) note("flow", { state: "off", reason: "reduced-motion" }); return; }
    root.classList.add("sb-motion");
    // Section heads: the rule is drawn and the label settles when the head comes into view.
    const heads = [...document.querySelectorAll(".section__kicker")];
    if ("IntersectionObserver" in window) {
      const seen = new IntersectionObserver(entries => entries.forEach(entry => {
        if (!entry.isIntersecting) return;
        entry.target.classList.add("is-in"); seen.unobserve(entry.target);
      }), { rootMargin: "0px 0px -12% 0px" });
      heads.forEach(head => seen.observe(head));
    } else heads.forEach(head => head.classList.add("is-in"));
    // Dust behind the page, once the entrance has had the main thread to itself.
    const hero = document.querySelector(".hero");
    if (hero) { quiet(); setTimeout(() => pageFlow(hero), 500); }
    // Dot field in the closing panel: the perforated plate shader (dotField; the flow behind it was taken out again, user 11-29 18:21); with no WebGL the two CSS layers do the same job.
    // Either way it works only while the panel is on screen.
    const cta = document.querySelector(".cta");
    if (cta) {
      const wide = window.matchMedia("(min-width: 768px)");
      let field = null, tried = false;
      const near = on => {
        cta.classList.toggle("is-near", on);
        // The field is not shown on phones, so nothing is set up there.
        if (on && !tried && wide.matches) { tried = true; field = dotField(cta) || null; if (!field) pointerField(cta); }
        field?.play(on);
      };
      if ("IntersectionObserver" in window) new IntersectionObserver(entries => near(entries[entries.length - 1].isIntersecting)).observe(cta);
      else near(true);
    }
    // The small pictures in the feature cards loop only while they are on screen.
    const pictures = [...document.querySelectorAll(".fx")];
    if (pictures.length && "IntersectionObserver" in window) {
      root.classList.add("sb-gate");
      const watch = new IntersectionObserver(entries => entries.forEach(entry => entry.target.classList.toggle("is-on", entry.isIntersecting)), { rootMargin: "60px 0px" });
      pictures.forEach(picture => watch.observe(picture));
    }
    // Scale at the foot: drawn from the left once the foot is in view.
    const foot = document.querySelector(".foot");
    if (foot && "IntersectionObserver" in window) {
      const drawn = new IntersectionObserver(entries => entries.forEach(entry => {
        if (!entry.isIntersecting) return;
        foot.classList.add("is-in"); drawn.disconnect();
      }), { threshold: 0.5 });
      drawn.observe(foot);
    } else foot?.classList.add("is-in");
    // Keys with a number on them press once, one after another, when their panel comes into view.
    if (gsap && "IntersectionObserver" in window) {
      const press = new IntersectionObserver(entries => entries.forEach(entry => {
        if (!entry.isIntersecting) return;
        press.unobserve(entry.target);
        gsap.fromTo(entry.target.querySelectorAll(".fx-n"), { y: 0 }, { y: 1.5, duration: 0.09, ease: "power1.in", yoyo: true, repeat: 1, stagger: 0.14, delay: 0.3, clearProps: "transform" });
      }), { threshold: 0.6 });
      document.querySelectorAll(".fx").forEach(card => { if (card.querySelector(".fx-n")) press.observe(card); });
    }
  }

  function init() {
    document.documentElement.classList.add("sb-js");
    // iOS Safari shows :active on a tap only when the page listens for touches.
    document.addEventListener("touchstart", () => {}, { passive: true });
    heroEntrance();
    showcase();
    roles();
    entrance();
    navigation();
    details();
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init, { once: true });
  else init();
})();
