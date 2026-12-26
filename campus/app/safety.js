/* Safety: short warnings where they are needed, a pause before something private is sent, reports, and one page with the rules and the helplines.
   What is allowed is decided in the database (supabase/migrations/20261226_safety.sql). */
(() => {
  "use strict";
  const A = (window.CampusApp = window.CampusApp || {}), C = A.cloud;
  A.WARN = { sell: "Show only the thing you sell. Do not share photos of people.", paper: "Documents only. Do not share photos of people.", card: "Only your own card. It is deleted after the check.", me: "Only your own photo. Never somebody else's.", open: "Do not share personal information. Be careful.", chat: "Never share an OTP, password, ID number or private photo. Never send money in advance." };
  // Something that should not go out by mistake. A phone number is normal between two people, not in front of a group.
  A.risky = (text, crowd) => { const s = String(text || "");
    if (/\b(otp|pin|cvv|password|passcode)\b\D{0,20}\d{3,8}\b/i.test(s) || /\b\d{4,8}\b.{0,14}\b(otp|pin|cvv)\b/i.test(s) || /\bpassword\s*(is|:|=)\s*\S{4,}/i.test(s)) return "secret";
    if (/(?:^|\D)(?:\d{4}[\s-]?){3}(?:\d{4})?(?!\d)/.test(s) && !/(?:^|\D)91[\s-]?[6-9]\d{4}[\s-]?\d{5}(?!\d)/.test(s) || /\b[A-Z]{5}\d{4}[A-Z]\b/.test(s)) return "id";
    return crowd && A.hasPhone(s) ? "phone" : ""; };
  A.RISK = { secret: ["This looks like a password or OTP", "Nobody needs it, not a friend, not a bank, not this app."], id: ["This looks like an ID or card number", "Somebody could use it in your name."], phone: ["This looks like a phone number", "Everyone in this group can read it and pass it on."] };
  A.REASONS = { ragging: "Ragging", harassment: "Harassment or threats", photos: "Asks for photos or private things", money: "Asks for money or an OTP", fake: "Not who they say they are", other: "Something else" };
  A.HELP = [["Any emergency", "Police, fire, ambulance", "112"], ["Women helpline", "Day and night", "181"], ["Anti-ragging helpline", "Day and night, free", "18001805522"], ["Cyber crime", "Fraud, blackmail, fake profiles", "1930"], ["Tele-MANAS", "Someone to talk to, day and night", "14416"], ["Dean Student Welfare", "Ragging and grievances", "05944233536"]];
  if (typeof document === "undefined") return;

  A.safetyScreens = ({ S, app, $, page, esc, ul, toast }) => {
    const here = () => location.hash, live = () => C.on && C.session && C.profile && C.profile.ready;
    const say = (n) => (n === "18001805522" ? "1800-180-5522" : n.startsWith("05944") ? "05944-" + n.slice(5) : n), calls = (l) => ul(l.map(([t, s, n]) => `<li><a href="tel:${n}"><span><b>${t}</b><small>${s}</small></span><span class="tag g">${say(n)}</span></a></li>`).join(""));

    // Before something private is sent. Resolves true when the person still wants to send it.
    A.pause = (kind) => new Promise((ok) => { const [t, s] = A.RISK[kind]; let yes = false; const d = A.sheet(`<h2>${t}</h2><p>${s}</p><button class="btn main wide" data-no>Change it</button><button class="btn wide" data-yes>Send anyway</button>`); d.querySelector("[data-no]").onclick = () => d.close(); d.querySelector("[data-yes]").onclick = () => { yes = true; d.close(); }; d.addEventListener("close", () => ok(yes)); });

    // The rules, once before the first message and again after 90 days.
    const KEY = "pantnagar-app:v1:rules";
    A.rulesOnce = () => {
      let at = 0; try { at = Number(localStorage.getItem(KEY)) || 0; } catch { return; } if (Date.now() - at < 90 * 864e5 || document.querySelector("dialog[open]")) return;
      const d = A.sheet(`<h2>Before you write</h2><ul class="rules"><li><b>Respect.</b> No ragging, threats or insults. Ragging in messages is ragging.</li><li><b>Privacy.</b> No photos of people, no phone or ID numbers of others.</li><li><b>Money.</b> Never share an OTP or pay in advance.</li><li><b>Help.</b> Report or block anyone, any time. Our student team answers.</li></ul><button class="btn main wide" data-ok>I understand</button><a class="btn wide" href="#safety">Read more</a>`);
      const done = () => { try { localStorage.setItem(KEY, String(Date.now())); } catch { /* shown again */ } }; d.querySelector("[data-ok]").onclick = () => { done(); d.close(); }; d.querySelector("a").onclick = () => { done(); d.close(); };
    };

    A.reportPerson = (id, name, after) => {
      const d = A.sheet(`<h2>Report ${esc(name || "this person")}</h2><form><div class="why6">${Object.entries(A.REASONS).map(([k, t]) => `<label><input type="radio" name="why" value="${k}" required><span>${t}</span></label>`).join("")}</div><label>What happened? <small>(if you want)</small><textarea name="words" maxlength="500" rows="2"></textarea></label><label class="latt"><input type="checkbox" name="block" checked><span>Block them too</span></label><p class="tiny">Our student team sees your name, their name and what you write here. It does not see your messages. They are not told who reported.</p><p class="err" role="alert"></p><button class="btn main wide">Send the report</button></form>`, "long");
      const f = d.querySelector("form"); f.onsubmit = async (e) => { e.preventDefault(); const b = f.querySelector("button"), why = f.why.value, block = f.block.checked; b.disabled = true; let sent = true; try { try { await C.reportPerson(id, why, A.text(f.words.value, 500), block); } catch (x) { if (x.status !== 404) throw x; sent = false; if (block) await C.dmBlock(id, true); } } catch (x) { b.disabled = false; f.querySelector(".err").textContent = C.say(x); return; }
        const l = why === "ragging" ? [A.HELP[2], A.HELP[5]] : why === "money" || why === "photos" || why === "fake" ? [A.HELP[3], A.HELP[1]] : [A.HELP[0], A.HELP[1]]; d.innerHTML = `<h2>${sent ? "Thank you. We got it." : "The report did not reach us"}</h2><p>${block ? "They cannot write to you any more. " : ""}${sent ? "Our team looks at it." : "Reports open soon. Until then, call one of these numbers."} If you are in danger, or it is serious, call now. Do not delete the messages, they are your proof.</p>${calls(l)}<button class="btn main wide" data-ok>Done</button>`; d.querySelector("[data-ok]").onclick = () => d.close(); if (after) after(block); };
    };

    S.safety = () => page("Safety", `<h2 style="margin-top:8px">Call for help</h2>${calls(A.HELP)}
      <h2>The rules</h2><ul class="rules"><li><b>No ragging.</b> Harassing juniors in messages or groups is ragging too.</li><li><b>No photos of people.</b> Photos are only for things in the market and for documents in Study.</li><li><b>No personal information.</b> Yours or anyone else's: phone, ID, room, OTP, bank.</li><li><b>No money in advance.</b> Meet in a public place on campus, see it, then pay.</li><li><b>Your real name.</b> Nobody writes here without a name.</li></ul>
      <h2>If someone troubles you</h2><ul class="rules"><li><b>Block.</b> Open the chat, tap the three dots, then Block.</li><li><b>Report.</b> Same place, or hold the message in a group.</li><li><b>Keep the proof.</b> Take a screenshot before you delete anything.</li><li><b>Blackmail with photos?</b> Do not pay. Call 1930, or 181 if you are a woman.</li></ul>
      <h2>What we can see</h2><p>Messages are encrypted on the way, not end to end. The people who hold the database key could read them. The team's screens do not show your private messages.</p><p>Made by students. Not an official university service.</p><a class="btn wide" href="../privacy.html">Privacy policy</a>`, live() ? "#me" : "#home");

    // The team's side.
    S.reports = async () => {
      if (!live() || !C.profile.admin) { location.replace("#home"); return; } const at = here(); page("Reports about people", '<p>Answer serious ones the same day. Private photos: within 2 hours.</p><div data-box><p class="dim">Loading…</p></div>', "#dashboard");
      const draw = async () => { let l; try { l = await C.reportsList(); } catch (e) { if (here() === at) $("[data-box]").innerHTML = `<p class="err" role="alert">${esc(C.say(e))}</p>`; return; } if (here() !== at) return;
        $("[data-box]").innerHTML = l.length ? l.map((r) => `<article class="pane" data-r="${r.id}"><h3>${esc(r.name)}</h3><p class="dim">${esc(r.line)}</p><p><b>${A.REASONS[r.why] || ""}</b>${r.body ? `<br>${esc(r.body)}` : ""}</p><p class="dim">From ${esc(r.by_name)}, ${A.ago(r.created_at)}${r.times > 1 ? `. Reported by ${r.times} people` : ""}</p><div class="acts"><button class="btn main" data-done>Answered</button><button class="btn stop" data-block>Block the account</button></div></article>`).join("") : "<p>No open reports.</p>";
        for (const a of app.querySelectorAll("[data-r]")) { const go = async (b, block) => { if (!b.dataset.sure) { b.dataset.sure = 1; b.textContent = "Tap again"; return; } b.disabled = true; try { await C.reportClose(Number(a.dataset.r), block); draw(); } catch (e) { b.disabled = false; toast(C.say(e)); } }; a.querySelector("[data-done]").onclick = (e) => go(e.currentTarget, false); a.querySelector("[data-block]").onclick = (e) => go(e.currentTarget, true); } };
      draw();
    };
  };
})();
