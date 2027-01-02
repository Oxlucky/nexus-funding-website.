const SUPABASE_URL="https://envtjllyrktyuhqazqmo.supabase.co";
const SUPABASE_PUBLISHABLE_KEY="sb_publishable_WUPyeknbVARFOtlrql4TMA_mMaGmlMU";
const supabaseClient=window.supabase.createClient(SUPABASE_URL,SUPABASE_PUBLISHABLE_KEY);
const byId=id=>document.getElementById(id);
function message(text,error=false){const el=byId("message");el.textContent=text;el.classList.toggle("error",error);el.style.display="block";}
function formatDate(value){if(!value)return "—";const d=new Date(value);return Number.isNaN(d.getTime())?"—":d.toLocaleDateString(undefined,{year:"numeric",month:"short",day:"numeric"});}
function addText(parent,tag,text,className){const el=document.createElement(tag);el.textContent=text;if(className)el.className=className;parent.appendChild(el);return el;}
let currentUserId=null;
let currentDisplayName="";
function setupProfileEditor(){
 const form=byId("profileForm");
 const input=byId("displayNameInput");
 byId("editProfileButton").addEventListener("click",()=>{input.value=currentDisplayName;form.classList.add("open");input.focus();});
 byId("cancelProfileButton").addEventListener("click",()=>{form.classList.remove("open");input.value=currentDisplayName;});
 form.addEventListener("submit",async event=>{
  event.preventDefault();
  const newName=input.value.trim();
  if(newName.length<2||newName.length>60){message("Please enter a name between 2 and 60 characters.",true);return;}
  const saveButton=byId("saveProfileButton");saveButton.disabled=true;saveButton.textContent="Saving…";
  try{
   const {data,error}=await supabaseClient.from("profiles").update({display_name:newName}).eq("id",currentUserId).select("id,display_name").maybeSingle();
   if(error)throw error;
   if(!data)throw new Error("Your profile was not updated. Please refresh and try again.");
   currentDisplayName=data.display_name;byId("traderName").textContent=currentDisplayName;form.classList.remove("open");message("Your display name has been updated successfully.");
  }catch(error){message(error.message||"We couldn't update your name. Please try again.",true);}
  finally{saveButton.disabled=false;saveButton.textContent="Save changes";}
 });
}
function money(value,currency="USD"){const n=Number(value||0);return n.toLocaleString(undefined,{style:"currency",currency:currency||"USD",maximumFractionDigits:2});}
function setEmpty(id,text){const el=byId(id);el.className="empty";el.textContent=text;}
function makeTable(headers,rows){const wrap=document.createElement("div");wrap.className="data-panel";const table=document.createElement("table");table.className="data-table";const thead=document.createElement("thead"),headRow=document.createElement("tr");headers.forEach(label=>addText(headRow,"th",label));thead.appendChild(headRow);table.appendChild(thead);const tbody=document.createElement("tbody");rows.forEach(values=>{const tr=document.createElement("tr");values.forEach(value=>{const td=document.createElement("td");if(value&&typeof value==="object"&&Object.prototype.hasOwnProperty.call(value,"text")){if(value.className)td.className=value.className;td.textContent=String(value.text??"—");}else td.textContent=String(value??"—");tr.appendChild(td);});tbody.appendChild(tr);});table.appendChild(tbody);wrap.appendChild(table);return wrap;}
async function loadTradingPerformance(challengeIds){
 const metrics=byId("performanceMetrics");
 try{
  if(!challengeIds.length){setEmpty("performanceMetrics","No challenge account is linked yet. Trading statistics will appear here when an account is activated and synced.");setEmpty("recentTrades","No trading records yet.");setEmpty("accountHistory","No account balance snapshots yet.");return;}
  const {data:accounts,error:accountError}=await supabaseClient.from("trading_accounts").select("id,challenge_id,platform,account_status,initial_balance,current_balance,current_equity").in("challenge_id",challengeIds);
  if(accountError)throw accountError;
  const accountList=byId("tradingAccountList");
  if(!accounts?.length){setEmpty("tradingAccountList","No trading account record is linked to your paid challenges yet.");setEmpty("performanceMetrics","No trading account is available yet. Performance figures will appear after an account is connected and synced.");setEmpty("recentTrades","No closed trades have been synced yet.");setEmpty("accountHistory","No account balance snapshots have been recorded yet.");return;}
  accountList.className="trading-account-grid";accountList.replaceChildren();
  accounts.forEach(account=>{
   const card=document.createElement("article");card.className="trading-account-card";
   const top=document.createElement("div");top.className="account-top";
   addText(top,"span",account.platform||"Trading platform","account-platform");
   addText(top,"span",String(account.account_status||"unknown").replaceAll("_"," "),"account-state");
   card.appendChild(top);
   const balances=document.createElement("div");balances.className="account-balance";
   [["Initial balance",account.initial_balance],["Current balance",account.current_balance],["Current equity",account.current_equity]].forEach(([label,value])=>{const item=document.createElement("div");addText(item,"small",label);addText(item,"strong",value==null?"—":money(value));balances.appendChild(item);});
   card.appendChild(balances);accountList.appendChild(card);
  });
  const accountIds=accounts.map(a=>a.id);
  const {data:trades,error:tradeError}=await supabaseClient.from("trade_history").select("id,trading_account_id,symbol,trade_type,volume,profit,commission,swap,opened_at,closed_at").in("trading_account_id",accountIds).not("closed_at","is",null).order("closed_at",{ascending:false});
  if(tradeError)throw tradeError;
  const closed=trades||[];
  const net=t=>Number(t.profit||0)+Number(t.commission||0)+Number(t.swap||0);
  const total=closed.reduce((sum,t)=>sum+net(t),0),wins=closed.filter(t=>net(t)>0).length,losses=closed.filter(t=>net(t)<0).length;
  metrics.replaceChildren();metrics.className="data-grid";
  const values=[["Closed trades",String(closed.length)],["Winning trades",String(wins)],["Losing trades",String(losses)],["Win rate",closed.length?((wins/closed.length)*100).toFixed(1)+"%":"—"],["Net trading P/L",money(total)]];
  values.forEach(([label,value])=>{const card=document.createElement("article");card.className="metric";addText(card,"small",label);const v=addText(card,"strong",value);if(label==="Net trading P/L")v.className=total>=0?"positive":"negative";metrics.appendChild(card);});
  const recent=closed.slice(0,10);
  if(!recent.length)setEmpty("recentTrades","No closed trades have been synced yet.");
  else{const rows=recent.map(t=>[{text:t.symbol||"—"},{text:t.trade_type||"—"},{text:String(t.volume??"—")},{text:money(net(t)),className:net(t)>=0?"positive":"negative"},{text:formatDate(t.closed_at)}]);const el=byId("recentTrades");el.className="";el.replaceChildren(makeTable(["Symbol","Type","Volume","Net P/L","Closed"],rows));}
  const {data:snapshots,error:snapshotError}=await supabaseClient.from("account_snapshots").select("trading_account_id,balance,equity,daily_profit_loss,total_profit_loss,recorded_at").in("trading_account_id",accountIds).order("recorded_at",{ascending:false}).limit(10);
  if(snapshotError)throw snapshotError;
  if(!snapshots?.length)setEmpty("accountHistory","No account balance snapshots have been recorded yet.");
  else{const rows=snapshots.map(s=>[{text:money(s.balance)},{text:money(s.equity)},{text:money(s.daily_profit_loss),className:Number(s.daily_profit_loss)>=0?"positive":"negative"},{text:money(s.total_profit_loss),className:Number(s.total_profit_loss)>=0?"positive":"negative"},{text:formatDate(s.recorded_at)}]);const el=byId("accountHistory");el.className="";el.replaceChildren(makeTable(["Balance","Equity","Daily P/L","Total P/L","Recorded"],rows));}
 }catch(error){setEmpty("performanceMetrics",error.message||"Trading performance could not be loaded.");setEmpty("recentTrades","Trade history is temporarily unavailable.");setEmpty("accountHistory","Account history is temporarily unavailable.");}
}
async function loadRewardHistory(userId){
 try{
  const {data:payouts,error}=await supabaseClient.from("payout_requests").select("requested_amount,approved_amount,currency,payout_status,payment_reference,requested_at,processed_at").eq("trader_id",userId).order("requested_at",{ascending:false});
  if(error)throw error;
  const el=byId("payoutHistory");el.replaceChildren();
  if(!payouts?.length){setEmpty("payoutHistory","You don't have any reward or payout requests yet. Your payout history will appear here when requests are submitted.");return;}
  el.className="";
  const rows=payouts.map(p=>[{text:money(p.requested_amount,p.currency)},{text:p.approved_amount==null?"—":money(p.approved_amount,p.currency)},{text:p.payout_status||"—"},{text:formatDate(p.requested_at)},{text:formatDate(p.processed_at)},{text:p.payment_reference||"—"}]);
  el.appendChild(makeTable(["Requested","Approved","Status","Requested on","Processed on","Reference"],rows));
 }catch(error){setEmpty("payoutHistory",error.message||"Reward history could not be loaded.");}
}
async function loadDashboard(){
 const {data:{session},error:sessionError}=await supabaseClient.auth.getSession();
 if(sessionError)throw sessionError;
 if(!session){window.location.replace("auth.html");return;}
 // Show the separate Admin Dashboard entry only when the database confirms active admin access.
 try{
  const {data:adminRole,error:adminError}=await supabaseClient.rpc("nexus_current_admin_role_v1");
  if(!adminError && adminRole){
   const adminArea=byId("portalAdminArea");
   if(adminArea && !byId("adminDashboardLink")){
    const adminLink=document.createElement("a");
    adminLink.id="adminDashboardLink";
    adminLink.className="admin-link";
    adminLink.href="admin.html";
    adminLink.textContent="Admin Area ↗";
    adminArea.appendChild(adminLink);
   }
  }
 }catch(_adminCheckError){ /* Keep the trader dashboard available if admin verification is unavailable. */ }
 byId("accountStatus").textContent="Signed in";
 // Keep the simulator entry separate from the paid challenge and broker account areas.
 const portalArea=byId("portalAdminArea");
 if(portalArea && !byId("simulatorDashboardLink")){
  const simulatorLink=document.createElement("a");
  simulatorLink.id="simulatorDashboardLink";
  simulatorLink.className="admin-link";
  simulatorLink.href="sim-terminal.html";
  simulatorLink.textContent="Open Simulator ↗";
  portalArea.appendChild(simulatorLink);
 }

 byId("traderEmail").textContent=session.user.email||"—";
 byId("createdAt").textContent=formatDate(session.user.created_at);
 const {data:profile,error:profileError}=await supabaseClient.from("profiles").select("display_name,created_at").eq("id",session.user.id).maybeSingle();
 if(profileError)throw profileError;
 currentUserId=session.user.id;
 currentDisplayName=profile?.display_name||session.user.user_metadata?.full_name||"Trader";
 byId("traderName").textContent=currentDisplayName;
 setupProfileEditor();
 const {data:challenges,error:challengeError}=await supabaseClient.from("challenges").select("id,account_size,purchase_price,currency,payment_status,challenge_status,purchased_at").eq("trader_id",session.user.id).order("created_at",{ascending:false});
 if(challengeError)throw challengeError;
 // Only paid challenges appear in the trader portal. Unpaid test records remain in the database for audit.
 const visibleChallenges=(challenges||[]).filter(item=>String(item.payment_status||"").toLowerCase()==="paid" && String(item.challenge_status||"").toLowerCase()!=="cancelled");
 const list=byId("challengeList");list.replaceChildren();
 if(!visibleChallenges.length){list.className="empty";list.textContent="No paid challenges are linked to your account yet. Challenge purchases will appear here after the payment system is approved and launched."; }
 else{
  list.className="";
  visibleChallenges.forEach(item=>{
   const row=document.createElement("div");row.className="challenge";
   addText(row,"span","Account: $"+Number(item.account_size).toLocaleString());
   addText(row,"span","Status: "+item.challenge_status);
   addText(row,"span","Payment: Paid");
   addText(row,"span","Purchased: "+formatDate(item.purchased_at));
   list.appendChild(row);
  });
 }
 await Promise.all([loadTradingPerformance(visibleChallenges.map(c=>c.id)),loadRewardHistory(session.user.id)]);
 const {data:plans,error:plansError}=await supabaseClient.from("challenge_plans").select("account_size,price,currency,is_active").eq("is_active",true).order("account_size",{ascending:true});
 if(plansError)throw plansError;
 const planList=byId("planList");planList.replaceChildren();
 if(!plans?.length){planList.className="empty";planList.textContent="No active plans are currently available.";}
 else plans.forEach(plan=>{
  const card=document.createElement("article");card.className="plan";
  addText(card,"strong","$"+Number(plan.account_size).toLocaleString());
  addText(card,"span",Number(plan.price).toLocaleString("en-US",{style:"currency",currency:plan.currency||"USD",maximumFractionDigits:0}));
  addText(card,"small","NEXUS ONE · PURCHASES NOT OPEN");
  const viewLink=document.createElement("a");
  viewLink.className="view-challenge";
  viewLink.href="nexus-one.html?account_size="+encodeURIComponent(String(plan.account_size));
  viewLink.textContent="View Challenge →";
  card.appendChild(viewLink);
  planList.appendChild(card);
 });
}
byId("logoutButton").addEventListener("click",async()=>{
 const button=byId("logoutButton");
 button.disabled=true;
 button.textContent="Logging out…";
 try{
  const {error}=await supabaseClient.auth.signOut();
  if(error)throw error;
  window.location.replace("auth.html");
 }catch(error){
  message(error.message||"We couldn't complete logout. Check your internet connection and try again.",true);
  button.disabled=false;
  button.textContent="Logout";
 }
});
// Keep the dashboard protected if this session is signed out or expires in another tab.
supabaseClient.auth.onAuthStateChange((event,session)=>{
 if(event==="SIGNED_OUT"||(!session&&event==="TOKEN_REFRESHED")){
  window.location.replace("auth.html");
 }
});
loadDashboard().catch(error=>{byId("accountStatus").textContent="Needs attention";message(error.message||"We couldn't load your account data. Please refresh and try again.",true);});
