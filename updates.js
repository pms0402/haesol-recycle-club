export function setupUpdates({canOpen,onOpen,onClose}) {
  const dialog=document.getElementById("updates");
  const trigger=document.getElementById("updates-open");
  const topics=[...dialog.querySelectorAll(".updates-topics button")];
  const video=dialog.querySelector("video");
  const comparison=document.getElementById("updates-compare");
  const split=document.getElementById("updates-split");

  let restorePointer=false;
  let active=topics[0];

  function select(topic) {
    if (topic!==active) video.pause();
    active=topic;
    for (const button of topics) {
      const selected=button===topic;
      const panel=document.getElementById(button.getAttribute("aria-controls"));
      button.setAttribute("aria-pressed",String(selected));
      panel.hidden=!selected;
      if (!selected) continue;
      for (const image of panel.querySelectorAll("[data-src]")) {
        if (image.dataset.poster) image.poster=image.dataset.poster;
        image.src=image.dataset.src;
        delete image.dataset.src;
      }
    }
  }

  function open() {
    if (dialog.open || !canOpen()) return;
    restorePointer=Boolean(document.pointerLockElement);
    onOpen();
    select(active);
    dialog.showModal();
  }

  trigger.addEventListener("click",open);
  for (const topic of topics) topic.addEventListener("click",()=>select(topic));
  for (const button of dialog.querySelectorAll(".updates-close,.updates-footer button")) {
    button.addEventListener("click",()=>dialog.close());
  }
  dialog.addEventListener("close",()=>{
    video.pause();
    onClose(restorePointer);
    const url=new URL(location.href);
    if (url.searchParams.get("view")==="updates") {
      url.searchParams.delete("view");
      history.replaceState(history.state,"",url);
    }
  });

  split.addEventListener("input",()=>{
    const before=Number(split.value);
    comparison.style.setProperty("--before",before+"%");
    comparison.dataset.edge=before===0 ? "after" : before===100 ? "before" : "";
    split.setAttribute("aria-valuetext",before===0 ? "업데이트 후만 표시" : before===100 ? "이전 화면만 표시" :
      "이전 "+before+"%, 업데이트 후 "+(100-before)+"%");
  });

  window.addEventListener("keydown",event=>{
    if (event.code!=="KeyU" || event.repeat || event.ctrlKey || event.metaKey || event.altKey) return;
    if (!dialog.open && !canOpen()) return;
    event.preventDefault();
    if (dialog.open) dialog.close();
    else open();
  });

  if (new URLSearchParams(location.search).get("view")==="updates") open();
}
