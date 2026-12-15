// Personal bests, badges and outfits use this browser's existing saves.
(() => {
  "use strict";
  const root = document.documentElement;
  const store = window.MarshyStorage;
  const page = root.dataset.page;
  const today = new Date();
  const month = today.getMonth()+1;
  const day = today.getDate();
  const events = {
    2: ["Valentine’s hearts", "💗", "Ribbon"],
    4: ["Spring picnic", "🌷", "Flower"],
    6: ["MarshyMellow birthday", "🎂", "Party hat"],
    8: ["Summer sky", "🌠", "Sunhat"],
    10: ["Spooky season", "🎃", "Witch hat"],
    12: ["Winter lights", "❄️", "Santa hat"]
  };
  const event = events[month];
  const eventKey = "season-" + today.getFullYear() + "-" + month;
  const locations = {projects:".projects-note", headset:".tracking-layout > div", games:".games-heading"};
  const memory = new Map();
  const read = (key, fallback) => {
    if (memory.has(key)) return memory.get(key);
    try { return JSON.parse(localStorage.getItem("marshy." + key)) ?? fallback; }
    catch { return fallback; }
  };
  const write = (key, value) => {
    memory.set(key,value);
    try { localStorage.setItem("marshy."+key, JSON.stringify(value)); return true; }
    catch { return false; }
  };
  const seasonFinds = () => Object.keys(locations).filter(id => read(eventKey+"."+id, false));
  const visited = read("visits", []);
  const visits = new Set(Array.isArray(visited) ? visited : []);
  visits.add(page);
  const saved = write("visits", [...visits]);
  const welcome = read("seen",false);
  write("seen",true);
  let installPrompt;
  window.addEventListener("beforeinstallprompt", e => {
    e.preventDefault();
    installPrompt = e;
    document.querySelectorAll(".install-app").forEach(button => button.hidden = false);
  });
  if ("serviceWorker" in navigator && window.isSecureContext) {
    navigator.serviceWorker.register("./sw.js").catch(() => { /* Regular browsing still works. */ });
  }
  function init() {
    const host = document.querySelector(".marshy-companion");
    if (!host) return;
    const pet = host.querySelector(".mascot-toggle");
    if (page === "games") {
      // Keep the arcade clear while making the passport reachable beside the game tabs.
      const shortcut = document.createElement("button");
      shortcut.className = "open-pass";
      shortcut.textContent = "My passport";
      shortcut.onclick = () => show("player");
      document.querySelector(".games-heading").append(shortcut);
    }
    const bubble = host.querySelector(".marshy-bubble");
    const portal = document.createElement("dialog");
    portal.className = "passport";
    portal.setAttribute("aria-labelledby","pass-title");
    portal.innerHTML = `
      <div class="pass-top"><strong id="pass-title">My Marshy passport</strong><button class="pass-close" aria-label="Close passport">×</button></div>
      <div class="pass-body">
        <div class="pass-intro"><span class="pass-portrait" aria-hidden="true"><span class="marshy-pet-sprite"></span></span><div><strong class="greeting"></strong><div class="pass-summary"></div></div></div>
        <nav class="pass-tabs" aria-label="Passport sections">
          <button data-section="rewards">Badges</button><button data-section="locker">Dress up</button><button data-section="player">Profile</button>
        </nav>
        <section id="rewards">
          <div class="event-card"></div>
          <ul class="badges"></ul>
        </section>
        <section id="locker" hidden>
          <h3>Mini Marshy’s wardrobe</h3>
          <div class="wardrobe"></div>
          <h3>Site colours</h3>
          <div class="palettes"></div>
          <p>Tap Mini Marshy’s head three times for a surprise. Drag to swap corners, or use the button below.</p>
          <button class="swap-corner">Swap corners</button>
        </section>
        <section id="player" hidden>
          <h3>Personal bests</h3><div class="pass-scores"></div>
          <p class="pass-pieces"></p>
          <label>Nickname <input maxlength="24" class="pass-name" placeholder="Explorer" autocomplete="off"></label>
          <label>Birthday (optional, DD/MM) <input class="pass-birthday" maxlength="5" inputmode="text" placeholder="14/06" autocomplete="off"></label>
          <button class="save-pass">Save profile</button>
          <p>Saved on this device. Your nickname stays separate from public leaderboards.</p>
          <button class="install-app" hidden>Install MarshyMellow</button>
          <details><summary>How to install</summary><p>Open your browser’s menu and choose Install or Add to Home Screen. On iPhone, look in the Share menu.</p></details>
        </section>
        <div role="status" class="pass-notice"></div>
      </div>`;
    document.body.append(portal);
    portal.addEventListener("keydown", event => event.stopPropagation());
    const find = selector => portal.querySelector(selector);
    const notice = text => { find(".pass-notice").textContent = text; };
    const name = find(".pass-name"), birthday = find(".pass-birthday");
    name.value = read("name","");
    birthday.value = read("birthday","");
    const dateString = [day,month].map(n => String(n).padStart(2,"0")).join("/");
    const prop = document.createElement("span");
    prop.className = "pet-prop";
    prop.setAttribute("aria-hidden","true");
    prop.textContent = ({games:"🎮",commissions:"📋",projects:"🔭",headset:"🔧",approved:"✍️",donate:"🎁","control-marshy":"⚡"})[page] || "";
    pet.append(prop);
    if (page === "games") {
      const equipment = {snake:"🍎", dungeon:"🗝️", "space-bullet-hell":"🚀"};
      const equip = game => { prop.textContent = equipment[game] || "🎮"; };
      equip(document.querySelector('[data-game-tab][aria-selected="true"]')?.dataset.gameTab);
      document.addEventListener("marshy-game-selected", e => equip(e.detail));
      document.addEventListener("marshy-flight-upgrade-collected", host.celebrate);
    }
    if (page === "commissions") {
      document.querySelector("#avatar-form").addEventListener("input", () => { prop.textContent = "✏️"; });
      document.querySelector("#avatar-form").addEventListener("submit", () => { prop.textContent = "📋"; });
    }
    const local = key => { try { return localStorage.getItem(key); } catch { return null; } };
    const scores = () => [
      ["Snake",Number(store.getItem("marshymellowSnakeBest")) || 0,"snake"],
      ["Dungeon",Number(store.getItem("marshymellowDungeonBest")) || 0,"dungeon"],
      ["Space Bullet Hell",Number(local("marshymellow.space-bullet-hell.best")) || 0,"space-bullet-hell"]
    ];
    const pieces = () => ["range-lens","range-module","wingman-beacon","wingman-relay"]
      .filter(id => local("marshymellow.space-bullet-hell.secret."+id) === "found").length;
    function badges() {
      const records = scores();
      const count = Number(host.dataset.found);
      return [
        ["🌍","World hopper","Visit three different pages", visits.size >= 3],
        ["🍡","Sweet tooth","Find your first hidden Marshy", count >= 1],
        ["🌈","Rainbow chaser","Find all seven hidden Marshys", count === 7],
        ["📷","Memory keeper","Favourite a photo", read("memory",false)],
        ["🎮","High score","Score in any arcade game",records.some(([,n])=>n>0)],
        ["🏆","Triple treat","Record a best in all three games",records.every(([,n])=>n>0)],
        ["🚀","Flight crew","Find all four flight upgrades",pieces() === 4],
        ["💗","Best friends","Give Mini Marshy three head pats",read("friend",false)],
        ["🌟","Seasonal star","Complete a seasonal hunt",read("seasonWinner",false)]
      ];
    }
    const equipped = () => read("outfit","auto");
    const accent = () => read("colour","classic");
    function dress() {
      const party = read("birthday","") === dateString;
      const auto = party ? "Party hat" : event?.[2] || "";
      root.dataset.hat = equipped() === "auto" ? auto : equipped();
      root.dataset.colour = accent();
      host.dataset.side = read("corner","right");
    }
    dress();
    const call = document.createElement("button");
    call.className = "open-pass";
    call.textContent = "My passport";
    const intro = document.createElement("div");
    const greet = () => (read("birthday","") === dateString ? "Happy birthday" : welcome ? "Welcome back" : "Welcome") + ", " + (read("name","") || "Explorer") + "!";
    intro.textContent = greet();
    intro.className = "pet-greeting";
    bubble.querySelector(".hunt-heading").after(intro,call);
    const menu = call.cloneNode(true);
    document.querySelector(".nav-links")?.append(menu);
    function section(id) {
      portal.querySelectorAll("[data-section]").forEach(button => {
        const active = button.dataset.section === id;
        button.setAttribute("aria-pressed",String(active));
        find("#"+button.dataset.section).hidden = !active;
      });
      notice(saved ? "" : "Storage unavailable. Progress may be lost on leaving this page.");
    }
    portal.querySelectorAll("[data-section]").forEach(b => b.onclick = () => section(b.dataset.section));
    function choices(container, key, items, selected) {
      container.replaceChildren(...items.map(([value,label,locked]) => {
        const button = document.createElement("button");
        button.setAttribute("aria-pressed",String(selected === value));
        button.textContent = label + (locked ? " · "+locked : "");
        button.disabled = Boolean(locked);
        button.onclick = () => {
          write(key,value); dress();
          for (const b of container.children) b.setAttribute("aria-pressed", String(b === button));
        };
        return button;
      }));
    }
    function render() {
      const rows = badges();
      const earned = rows.filter(r=>r[3]).length;
      intro.textContent = find(".greeting").textContent = greet();
      find(".pass-summary").textContent = earned + " / " + rows.length + " badges · " + host.dataset.found + " / 7 Marshys";
      find(".badges").replaceChildren(...rows.map(([emoji,title,hint,done])=>{
        const item = document.createElement("li");
        item.className = done ? "earned" : "";
        const heading = document.createElement("strong");
        heading.textContent = emoji + " " + title + (done ? " ✓" : "");
        const line = document.createElement("small");
        line.textContent = hint;
        item.append(heading,line);
        return item;
      }));
      const card = find(".event-card");
      card.hidden = !event;
      if (event) {
        const found = seasonFinds();
        const title = document.createElement("strong");
        title.textContent = event[1]+" "+event[0]+" · "+found.length+"/3";
        card.replaceChildren(title,document.createElement("br"),found.length === 3 ?
          "You unlocked the star crown!" : "Find three "+event[1]+" tokens before the end of "+today.toLocaleString("en",{month:"long"})+".");
        const links = document.createElement("div");
        for (const id of Object.keys(locations)) {
          const link = document.createElement("a");
          link.href = id+".html#season-token";
          link.textContent = (found.includes(id) ? "✓ " : "") + id;
          links.append(link);
        }
        card.append(links);
      }
      choices(find(".wardrobe"),"outfit",[
        ["auto","Seasonal"],["none","No hat"],["Ribbon","Ribbon",!rows[1][3] && "Sweet tooth"],
        ["Flower","Flower",!rows[3][3] && "Memory keeper"],["Party hat","Party hat",!rows[7][3] && "Best friends"],
        ["Crown","Star crown",!rows[8][3] && "Seasonal star"],["Halo","Halo",!rows[5][3] && "Triple treat"]
      ],equipped());
      choices(find(".palettes"),"colour",[
        ["classic","Classic"],["lagoon","Lagoon",!rows[0][3] && "World hopper"],
        ["violet","Violet",!rows[4][3] && "High score"],["sunrise","Sunrise",!rows[2][3] && "Rainbow chaser"]
      ],accent());
      find(".pass-scores").replaceChildren(...scores().map(([game,number,id])=>{
        const link = document.createElement("a");
        link.href = "games.html#"+id;
        link.textContent = game+" · "+number.toLocaleString()+(id === "space-bullet-hell" ? " km" : " pts");
        return link;
      }));
      find(".pass-pieces").textContent = pieces()+" / 4 flight upgrades · "+host.dataset.found+" / 7 hidden Marshys";
    }
    function show(tab) {
      render(); section(tab);
      find(".install-app").hidden = !installPrompt;
      portal.showModal();
      portal.scrollTop = 0;
    }
    call.onclick = () => {
      host.querySelector(".hunt-close").click();
      show("rewards");
    };
    menu.onclick = () => {
      document.querySelector('.nav-menu-toggle[aria-expanded="true"]')?.click();
      document.querySelector(".nav-menu-toggle")?.focus();
      show("rewards");
    };
    find(".pass-close").onclick = () => portal.close();
    portal.onclick = e => { if (e.target === portal && e.target.closest(".pass-body") === null) portal.close(); };
    find(".save-pass").onclick = () => {
      const value = birthday.value.trim();
      const [d,m] = value.split("/").map(Number);
      if (value && (!/^\d{2}\/\d{2}$/.test(value) || m<1 || m>12 || d<1 || d>new Date(2000,m,0).getDate())) {
        notice("Use a real day and month, such as 14/06."); return;
      }
      const nameSaved = write("name",name.value.trim());
      const ok = write("birthday",value) && nameSaved;
      dress(); render(); notice(ok ? "Saved on this device." : "This profile could not be saved.");
    };
    find(".install-app").onclick = async () => {
      if (!installPrompt) return;
      await installPrompt.prompt(); installPrompt = null; find(".install-app").hidden = true;
    };
    document.addEventListener("marshy-memory", () => write("memory",true));
    if (event && locations[page]) {
      const token = document.createElement("button");
      token.id = "season-token";
      token.textContent = event[1];
      token.title = "Collect a " + event[0] + " token";
      token.setAttribute("aria-label",token.title);
      const mark = () => token.setAttribute("aria-pressed", String(seasonFinds().includes(page)));
      mark();
      token.onclick = () => {
        write(eventKey+"."+page,true); mark();
        if (seasonFinds().length === 3) write("seasonWinner",true);
        host.celebrate(); show("rewards");
      };
      document.querySelector(locations[page])?.append(token);
      if (location.hash === "#season-token") token.scrollIntoView({block:"center"});
    }
    function swap() {
      write("corner",host.dataset.side === "left" ? "right" : "left"); dress();
    }
    find(".swap-corner").onclick = swap;
    let start, moved = false, pats = 0;
    pet.addEventListener("pointerdown", e => {
      moved = false;
      start = e.clientX;
      pet.setPointerCapture(e.pointerId);
    });
    pet.addEventListener("pointerup", e => {
      if (Math.abs(e.clientX - start) < 38) return;
      moved = true;
      write("corner", e.clientX < innerWidth / 2 ? "left" : "right");
      dress(); host.celebrate();
    });
    pet.addEventListener("click", e => {
      if (moved && e.detail) { e.stopImmediatePropagation(); moved = false; return; }
      if (!e.detail || e.clientY > pet.getBoundingClientRect().top + pet.offsetHeight * .48) return;
      if (++pats % 3 !== 0) return;
      e.stopImmediatePropagation();
      write("friend",true); host.celebrate();
      intro.textContent = "♡ Best friends! Your party hat is ready in Dress up.";
      bubble.hidden = false;
      pet.setAttribute("aria-expanded","true");
      host.querySelector(".hunt-close").focus({preventScroll:true});
    },true);
  }
  document.addEventListener("DOMContentLoaded",init,{once:true});
})();
