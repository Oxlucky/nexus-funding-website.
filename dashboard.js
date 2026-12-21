const SUPABASE_URL="https://envtjllyrktyuhqazqmo.supabase.co";
const SUPABASE_PUBLISHABLE_KEY="sb_publishable_WUPyeknbVARFOtlrql4TMA_mMaGmlMU";
const supabaseClient=window.supabase.createClient(SUPABASE_URL,SUPABASE_PUBLISHABLE_KEY);
const byId=id=>document.getElementById(id);
function message(text,error=false){const el=byId("message");el.textContent=text;el.classList.toggle("error",error);el.style.display="block";}
function formatDate(value){if(!value)return "—";const d=new Date(value);return Number.isNaN(d.getTime())?"—":d.toLocaleDateString(undefined,{year:"numeric",month:"short",day:"numeric"});}
function addText(parent,tag,text,className){const el=document.createElement(tag);el.textContent=text;if(className)el.className=className;parent.appendChild(el);return el;}
async function loadDashboard(){
 const {data:{session},error:sessionError}=await supabaseClient.auth.getSession();
 if(sessionError)throw sessionError;
 if(!session){window.location.replace("auth.html");return;}
 byId("accountStatus").textContent="Signed in";
 byId("traderEmail").textContent=session.user.email||"—";
 byId("createdAt").textContent=formatDate(session.user.created_at);
 const {data:profile,error:profileError}=await supabaseClient.from("profiles").select("display_name,created_at").eq("id",session.user.id).maybeSingle();
 if(profileError)throw profileError;
 byId("traderName").textContent=profile?.display_name||session.user.user_metadata?.full_name||"Trader";
 const {data:challenges,error:challengeError}=await supabaseClient.from("challenges").select("id,account_size,purchase_price,currency,payment_status,challenge_status,purchased_at").eq("trader_id",session.user.id).order("created_at",{ascending:false});
 if(challengeError)throw challengeError;
 const list=byId("challengeList");list.replaceChildren();
 if(!challenges?.length){list.className="empty";list.textContent="You don't have any challenges yet. Challenge purchases will become available after launch."; }
 else{
  list.className="";
  challenges.forEach(item=>{
   const row=document.createElement("div");row.className="challenge";
   addText(row,"span","Account: $"+Number(item.account_size).toLocaleString());
   addText(row,"span","Status: "+item.challenge_status);
   addText(row,"span","Payment: "+item.payment_status);
   addText(row,"span","Purchased: "+formatDate(item.purchased_at));
   list.appendChild(row);
  });
 }
 const {data:plans,error:plansError}=await supabaseClient.from("challenge_plans").select("account_size,price,currency,is_active").eq("is_active",true).order("account_size",{ascending:true});
 if(plansError)throw plansError;
 const planList=byId("planList");planList.replaceChildren();
 if(!plans?.length){planList.className="empty";planList.textContent="No active plans are currently available.";}
 else plans.forEach(plan=>{
  const card=document.createElement("article");card.className="plan";
  addText(card,"strong","$"+Number(plan.account_size).toLocaleString());
  addText(card,"span",Number(plan.price).toLocaleString("en-US",{style:"currency",currency:plan.currency||"USD",maximumFractionDigits:0}));
  addText(card,"small","NEXUS ONE · PURCHASES NOT OPEN");
  planList.appendChild(card);
 });
}
byId("logoutButton").addEventListener("click",async()=>{
 byId("logoutButton").disabled=true;
 const {error}=await supabaseClient.auth.signOut();
 if(error){message(error.message,true);byId("logoutButton").disabled=false;return;}
 window.location.replace("auth.html");
});
loadDashboard().catch(error=>{byId("accountStatus").textContent="Needs attention";message(error.message||"We couldn't load your account data. Please refresh and try again.",true);});
