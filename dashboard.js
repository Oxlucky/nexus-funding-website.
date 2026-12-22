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
async function loadDashboard(){
 const {data:{session},error:sessionError}=await supabaseClient.auth.getSession();
 if(sessionError)throw sessionError;
 if(!session){window.location.replace("auth.html");return;}
 byId("accountStatus").textContent="Signed in";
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
