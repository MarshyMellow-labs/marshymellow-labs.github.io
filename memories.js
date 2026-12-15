// The only shared identifier is the path of a photo already in the public gallery.
function createMemories({capture, open, redraw}) {
  const el = id => document.getElementById(id);
  const year = el("memory-year"), month = el("memory-month"), album = el("memory-album");
  const timeline = el("memory-timeline"), message = el("memory-message");
  const favourite = el("memory-favourite"), feedback = el("memory-feedback");
  const key = "marshymellow.scrapbook.v1";
  let library = {hearts:[], albums:[]};
  let photos = [], current, feature, rotation;
  const dates = new WeakMap();
  function date(photo) {
    if (!dates.has(photo)) {
      const value = new Date(capture(photo) || NaN);
      dates.set(photo, Number.isFinite(value.getTime()) ? value : null);
    }
    return dates.get(photo);
  }
  function anniversary(photo) {
    const d = date(photo), now = new Date();
    return d && d.getFullYear() < now.getFullYear() && d.getMonth() === now.getMonth() && d.getDate() === now.getDate();
  }
  function read() {
    try {
      const data = JSON.parse(localStorage.getItem(key));
      if (Array.isArray(data?.hearts) && Array.isArray(data.albums) &&
          data.albums.every(a => typeof a?.name === "string" && Array.isArray(a.items))) library = data;
    } catch { /* Keep an in-memory library if storage is unavailable. */ }
  }
  read();
  function save(note) {
    try {
      localStorage.setItem(key, JSON.stringify(library));
      return note;
    } catch { return "Storage unavailable. Changes last until you leave this page."; }
  }
  function options(select, pairs) {
    const previous = select.value;
    select.replaceChildren(...pairs.map(([value,label]) => new Option(label, value)));
    if (pairs.some(([value]) => value === previous)) select.value = previous;
  }
  function albums() {
    options(album, [["","All pictures"],["stars","♡ Favourites"],["today","On this day"],
      ...library.albums.map(a => ["own-" + a.name, a.name])]);
    el("memory-delete").hidden = !album.value.startsWith("own-");
  }
  const months = Array.from({length:12}, (_,i) =>
    [String(i+1), new Date(2020,i,1).toLocaleString(undefined,{month:"long"})]);
  options(month, [["","All months"], ...months]);
  function timeFilter(photo) {
    const d = date(photo);
    return (!year.value || String(d?.getFullYear()) === year.value) &&
      (!month.value || (d && String(d.getMonth()+1) === month.value));
  }
  function matches(photo) {
    if (!timeFilter(photo)) return false;
    if (!album.value) return true;
    if (album.value === "today") return anniversary(photo);
    const list = album.value === "stars" ? library.hearts :
      library.albums.find(a => "own-" + a.name === album.value)?.items;
    return list?.includes(photo.image_path);
  }
  function update() {
    message.textContent = "";
    el("memory-delete").hidden = !album.value.startsWith("own-");
    for (const b of timeline.children) b.setAttribute("aria-pressed",
      String(b.dataset.period === year.value + "-" + month.value));
    redraw();
  }
  for (const field of [year, month, album]) field.addEventListener("change", update);
  el("memory-clear").onclick = () => {
    year.value = month.value = album.value = el("gallery-search").value = "";
    update();
  };
  el("memory-delete").onclick = () => {
    if (!confirm("Remove this local album? The pictures will stay in the scrapbook.")) return;
    library.albums = library.albums.filter(a => "own-" + a.name !== album.value);
    albums(); update();
    message.textContent = save("Album removed.");
  };

  function present(photo) {
    feature = photo;
    const image = el("featured-preview");
    image.hidden = false;
    image.src = photo.preview;
    el("feature-label").textContent = anniversary(photo) ? "On this day · " + date(photo).getFullYear() : "From the scrapbook";
    el("feature-title").textContent = photo.title || "A little Marshy memory";
    el("feature-world").textContent = photo.world_name || "";
  }
  let paused = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const toggle = el("feature-toggle");
  const strip = el("memory-strip");
  function advance() {
    if (photos.length > 1) present(photos[(photos.indexOf(feature) + 1) % photos.length]);
  }
  function schedule() {
    clearInterval(rotation);
    toggle.textContent = paused ? "Play" : "Pause";
    toggle.hidden = photos.length < 2;
    if (paused || toggle.hidden) return;
    rotation = setInterval(() => {
      // Play and the photo retain focus after interaction. Neither should stop the timer.
      if (document.hidden || el("image-viewer").open) return;
      const box = strip.getBoundingClientRect();
      if (box.bottom > 0 && box.top < innerHeight) advance();
    }, 6000);
  }
  toggle.onclick = () => {
    paused = !paused;
    if (!paused) advance();
    schedule();
  };
  el("featured-picture").onclick = () => open(feature, el("featured-picture"));
  el("featured-preview").onerror = () => {
    const preview = el("featured-preview");
    if (feature && preview.src !== feature.full) preview.src = feature.full;
    else preview.hidden = true;
  };
  function populate(list) {
    photos = list;
    albums();
    const years = new Set(), periods = new Map();
    for (const photo of photos) {
      const d = date(photo);
      if (!d) continue;
      const y = String(d.getFullYear()), m = String(d.getMonth()+1);
      years.add(y);
      const period = y + "-" + m;
      if (!periods.has(period)) periods.set(period,{y,m,count:0});
      periods.get(period).count++;
    }
    options(year,[["","All years"], ...[...years].map(y => [y,y])]);
    timeline.replaceChildren();
    for (const [period,{y,m,count}] of periods) {
      const button = document.createElement("button");
      button.type = "button";
      button.dataset.period = period;
      button.textContent = months[Number(m)-1][1] + " " + y + " · " + count;
      button.setAttribute("aria-pressed",String(year.value + "-" + month.value === period));
      button.onclick = () => { year.value = y; month.value = m; update(); };
      timeline.append(button);
    }
    timeline.hidden = periods.size < 2;
    strip.hidden = !photos.length;
    const previous = photos.find(photo => photo.image_path === feature?.image_path);
    if (photos.length) present(previous || photos.find(anniversary) || photos[new Date().getDate() % photos.length]);
    else feature = null;
    schedule();
  }
  function toggleIn(list) {
    const index = list.indexOf(current.image_path);
    if (index < 0) list.push(current.image_path);
    else list.splice(index,1);
  }
  function updateHeart() {
    const liked = library.hearts.includes(current.image_path);
    favourite.setAttribute("aria-pressed",String(liked));
    favourite.textContent = liked ? "♥ Favourited" : "♡ Favourite";
  }
  favourite.onclick = () => {
    toggleIn(library.hearts);
    feedback.textContent = save("Favourites updated.");
    updateHeart();
    document.dispatchEvent(new Event("marshy-memory"));
  };
  function show(photo) {
    current = photo;
    feedback.textContent = "";
    el("memory-url").hidden = true;
    el("album-name").value = "";
    updateHeart();
    el("album-choices").replaceChildren(...library.albums.map(a => {
      const label = document.createElement("label");
      const check = document.createElement("input");
      check.type = "checkbox";
      check.checked = a.items.includes(photo.image_path);
      check.onchange = () => {
        toggleIn(a.items);
        feedback.textContent = save("Album updated.");
      };
      label.append(check, " " + a.name);
      return label;
    }));
  }
  el("album-create").onsubmit = event => {
    event.preventDefault();
    const name = el("album-name").value.trim();
    if (!name || library.albums.some(a => a.name.toLowerCase() === name.toLowerCase())) {
      feedback.textContent = "Choose a new album name.";
      return;
    }
    library.albums.push({name,items:[current.image_path]});
    event.target.reset();
    albums(); show(current);
    feedback.textContent = save("Created album and added this picture.");
  };
  el("memory-copy").onclick = async () => {
    const url = new URL("scrapbook.html", location.href);
    url.searchParams.set("photo",current.image_path);
    try { await navigator.clipboard.writeText(url.href); feedback.textContent = "Picture link copied."; }
    catch {
      const input = el("memory-url");
      input.value = url.href; input.hidden = false; input.select();
      feedback.textContent = "Copy the selected link.";
    }
  };
  return {matches, populate, show, filtered: () => Boolean(year.value || month.value || album.value),
    empty: () => album.value === "today" ? "No memories from this day in earlier years match your filters." :
      "No pictures match these filters."};
}
