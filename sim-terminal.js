const SUPABASE_URL="https://envtjllyrktyuhqazqmo.supabase.co";
const SUPABASE_PUBLISHABLE_KEY="sb_publishable_WUPyeknbVARFOtlrql4TMA_mMaGmlMU";
const supabaseClient=window.supabase.createClient(SUPABASE_URL,SUPABASE_PUBLISHABLE_KEY);
const endpoint=SUPABASE_URL+"/functions/v1/nexus-sim-engine-v1";
const statusEl=document.getElementById("status");
const createButton=document.getElementById("createButton");
const accountEl=document.getElementById("account");
const marketTestButton=document.getElementById("marketTestButton");
const marketResult=document.getElementById("marketResult");
const marketEndpoint=SUPABASE_URL+"/functions/v1/nexus-market-data-test-v1";
function showStatus(text,error=false){statusEl.textContent=text;statusEl.style.borderColor=error?"#813a32":"#355342";statusEl.style.color=error?"#ffd9d4":"#d9f6e5";}
function money(value){return Number(value||0).toLocaleString("en-US",{style:"currency",currency:"USD",minimumFractionDigits:2,maximumFractionDigits:2});}
async function getSession(){
 const {data,error}=await supabaseClient.auth.getSession();
 if(error)throw error;
 if(!data.session){window.location.replace("auth.html?return_to=sim-terminal.html");return null;}
 return data.session;
}
async function callEngine(action,extra={},session){
 const response=await fetch(endpoint,{method:"POST",headers:{"Content-Type":"application/json","apikey":SUPABASE_PUBLISHABLE_KEY,"Authorization":"Bearer "+session.access_token},body:JSON.stringify({action,...extra})});
 const payload=await response.json().catch(()=>({error:"The simulator returned an unreadable response."}));
 if(!response.ok)throw new Error(payload.error||payload.message||("Simulator request failed ("+response.status+")."));
 return payload;
}
async function testMarketFeed(){
 if(!activeSession)return;
 marketTestButton.disabled=true;marketResult.hidden=false;marketResult.textContent="Testing secure Twelve Data connection…";
 try{
  const response=await fetch(marketEndpoint,{method:"POST",headers:{"Content-Type":"application/json","apikey":SUPABASE_PUBLISHABLE_KEY,"Authorization":"Bearer "+activeSession.access_token},body:JSON.stringify({})});
  const result=await response.json().catch(()=>({error:"Unreadable response"}));
  if(!response.ok||!result.success)throw new Error(result.message||result.error||("Market data test failed ("+response.status+")."));
  const c=result.candle;
  marketResult.textContent="Connection successful · "+result.provider+" · "+result.instrument+" · "+result.timeframe+"\nTime: "+c.datetime+"\nOpen: "+c.open+" | High: "+c.high+" | Low: "+c.low+" | Close: "+c.close+"\n"+(result.note||"");
 }catch(error){marketResult.textContent=error.message||"Market data test failed.";}
 finally{marketTestButton.disabled=false;}
}
function renderAccount(payload){
 const account=payload.account||payload;
 document.getElementById("balance").textContent=money(account.current_balance);
 document.getElementById("equity").textContent=money(account.current_equity);
 document.getElementById("accountStatus").textContent=String(account.account_status||"—").replaceAll("_"," ");
 accountEl.hidden=false;
}
let activeSession=null;
async function initialize(){
 try{
  activeSession=await getSession();
  if(!activeSession)return;
  createButton.disabled=false;
  marketTestButton.disabled=false;
  showStatus("Secure login confirmed. Your simulator account is separate from your paid challenge.");
 }catch(error){showStatus(error.message||"Could not verify your login session.",true);}
}
marketTestButton.addEventListener("click",testMarketFeed);
createButton.addEventListener("click",async()=>{
 if(!activeSession)return;
 createButton.disabled=true;showStatus("Creating or loading your simulator account…");
 try{
  const result=await callEngine("create_account",{initial_balance:10000},activeSession);
  renderAccount(result);
  showStatus("Simulator account loaded successfully. Trading remains disabled while market data and order execution are being built.");
 }catch(error){showStatus(error.message||"Simulator account could not be loaded.",true);}
 finally{createButton.disabled=false;}
});
supabaseClient.auth.onAuthStateChange((event,session)=>{
 if(event==="SIGNED_OUT"||!session){window.location.replace("auth.html");return;}
 activeSession=session;
});
initialize();
