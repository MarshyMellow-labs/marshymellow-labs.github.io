(() => {
  const tours = {
    house:[
      ["The terrace", "Start by the fire pit on the deck. The coastline runs right below the house."],
      ["The night sky", "Look for the star map and astronomical clock, then see if you can find the lighthouse."],
      ["Movie night", "Bring a few friends inside for games or put something on the video player."]
    ],
    remake:[
      ["The portrait", "The glowing star from my homepage has a place on the wall in this Unity 6 remake."],
      ["A quiet corner", "The candles and soft lighting set the mood for a night in. There’s a video player for watching together."]
    ]
  };
  const dialog = document.querySelector(".world-dialog");
  const byId = id => document.getElementById(id);
  dialog.querySelector(".tour-close").onclick = () => dialog.close();
  document.querySelectorAll(".projects-world").forEach(world => {
    const preview = world.querySelector("img");
    const trigger = document.createElement("button");
    trigger.className = "tour-trigger";
    trigger.textContent = "Explore photo";
    world.querySelector("a").after(trigger);
    const zoom = document.createElement("button");
    zoom.className = "tour-preview";
    zoom.setAttribute("aria-label","Explore " + world.querySelector("h2").textContent);
    preview.replaceWith(zoom); zoom.append(preview);
    trigger.onclick = zoom.onclick = () => {
      const stops = tours[world.id];
      let index = 0;
      dialog.dataset.world = world.id;
      byId("tour-title").textContent = world.querySelector("h2").textContent;
      byId("tour-visit").href = world.querySelector("a").href;
      byId("tour-photo").src = preview.src;
      byId("tour-photo").alt = preview.alt;
      byId("tour-history").textContent = "Added to Projects on " + document.querySelector('.milestones a[href="#'+world.id+'"]').previousElementSibling.textContent + ".";
      const pins = stops.map(([title],i) => {
        const button = document.createElement("button");
        button.textContent = i + 1;
        button.setAttribute("aria-label",title);
        button.onclick = () => select(i);
        return button;
      });
      function select(i) {
        index = i;
        byId("tour-feature").textContent = stops[i][0];
        byId("tour-caption").textContent = stops[i][1];
        pins.forEach((b,n) => b.setAttribute("aria-pressed",String(n===i)));
      }
      byId("tour-spots").replaceChildren(...pins);
      byId("tour-next").onclick = () => select((index+1)%pins.length);
      select(0); dialog.showModal(); dialog.scrollTop = 0;
    };
  });
  const tabs = document.querySelectorAll(".timeline-tabs button");
  tabs.forEach(tab => tab.onclick = () => {
    tabs.forEach(b => b.setAttribute("aria-pressed",String(tab===b)));
    document.querySelectorAll(".milestones li").forEach(item => {
      item.hidden = tab.dataset.show !== "all" && item.dataset.type !== tab.dataset.show;
    });
  });
})();
