// Shared signup logic: sends to the Kit "Get Hired Waitlist" form (id 10265939).
(function(){
  var KIT_FORM_ID = "10265939";
  var form = document.getElementById("waitlist");
  var btn = form.querySelector("button[type=submit]");
  var label = btn.textContent;
  var err = document.getElementById("error");
  var ok = document.getElementById("success");
  document.querySelectorAll("[data-jump]").forEach(function(a){
    a.addEventListener("click", function(e){
      e.preventDefault();
      (ok.hidden ? form : ok).scrollIntoView({behavior:"smooth", block:"center"});
      if (ok.hidden) setTimeout(function(){ form.first_name.focus({preventScroll:true}); }, 400);
    });
  });
  function show(m){ err.textContent = m; err.hidden = false; }
  form.addEventListener("submit", function(e){
    e.preventDefault(); err.hidden = true;
    var f = form.first_name.value.trim(), l = form.last_name.value.trim(), m = form.email.value.trim();
    if (!f || !l) return show("Please add your first and last name.");
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(m)) return show("Please enter a valid email address, like you@example.com.");
    var d = new FormData();
    d.append("email_address", m); d.append("first_name", f); d.append("fields[last_name]", l);
    btn.disabled = true; btn.textContent = "Adding you…";
    fetch("https://app.kit.com/forms/" + KIT_FORM_ID + "/subscriptions", {method:"POST", body:d, mode:"no-cors"})
      .then(function(){ form.hidden = true; ok.hidden = false; ok.scrollIntoView({behavior:"smooth", block:"center"}); })
      .catch(function(){ btn.disabled = false; btn.textContent = label; show("Something went wrong. Please check your connection and try again."); });
  });
})();
