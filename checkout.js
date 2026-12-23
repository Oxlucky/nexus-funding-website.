const SUPABASE_URL="https://envtjllyrktyuhqazqmo.supabase.co";
const SUPABASE_PUBLISHABLE_KEY="sb_publishable_WUPyeknbVARFOtlrql4TMA_mMaGmlMU";
const supabaseClient=window.supabase.createClient(SUPABASE_URL,SUPABASE_PUBLISHABLE_KEY);
const checkoutStyle=document.createElement("style");
checkoutStyle.textContent=`
.checkout-panel{display:none;max-width:620px;margin:28px auto 0;padding:24px;background:#0c1d15;border:1px solid #34714f;border-radius:9px}
.checkout-panel.open{display:block}.checkout-panel h3{margin:0 0 8px;font:800 22px Manrope,sans-serif;color:#fff}
.checkout-panel p{font-size:12px;line-height:1.7;color:#b7c4bc}
.checkout-panel label{display:block;margin:16px 0 7px;font-size:11px;color:#dce9e0}
.checkout-panel input{width:100%;padding:13px;background:#07130f;border:1px solid #345340;border-radius:5px;color:#fff;font:14px 'DM Sans',sans-serif}
.checkout-panel button{width:100%;margin-top:16px;padding:13px;border:0;border-radius:5px;background:#159957;color:#04140c;font-weight:800;cursor:pointer}
.checkout-panel button:disabled{opacity:.6;cursor:wait}.checkout-status{margin-top:14px;padding:12px;border-radius:5px;background:#102a1d;color:#d8f7e5;font-size:12px;line-height:1.6}
.checkout-status.error{background:#301614;color:#ffd9d4}.checkout-actions{display:flex;gap:10px;flex-wrap:wrap}
.account-card .checkout-select{margin-top:16px;padding:10px 13px;border:1px solid #48c987;border-radius:4px;background:#123321;color:#eafff2;font-size:11px;font-weight:700;cursor:pointer}
`;
document.head.appendChild(checkoutStyle);
const grid=document.querySelector(".account-grid");
if(grid){
 const panel=document.createElement("section");
 panel.className="checkout-panel";panel.id="checkoutPanel";
 panel.innerHTML='<h3>Start your NEXUS ONE challenge</h3><p id="checkoutPlanText">Selected account</p><form id="checkoutForm"><label for="mpesaPhone">M-Pesa phone number</label><input id="mpesaPhone" type="tel" inputmode="tel" autocomplete="tel" placeholder="07XXXXXXXX or 01XXXXXXXX" required maxlength="13"><p>Use a Kenyan mobile number. This checkout currently uses Safaricom Daraja Sandbox for testing only; no live customer payment will be collected.</p><button id="checkoutSubmit" type="submit">Continue to M-Pesa prompt</button></form><div id="checkoutStatus" class="checkout-status" role="status" aria-live="polite" hidden></div>';
 grid.insertAdjacentElement("afterend",panel);
 const form=document.getElementById("checkoutForm");
 const statusBox=document.getElementById("checkoutStatus");
 const submit=document.getElementById("checkoutSubmit");
 let selectedPlan=null;
 function showStatus(message,isError=false){statusBox.hidden=false;statusBox.textContent=message;statusBox.classList.toggle("error",isError);}
 function safeText(value){return String(value??"");}
 async function getActivePlans(){
  const {data,error}=await supabaseClient.from("challenge_plans").select("id,account_size,price,currency,is_active").eq("is_active",true);
  if(error)throw error;
  return data||[];
 }
 function openCheckout(plan){
  selectedPlan=plan;
  document.getElementById("checkoutPlanText").textContent="$"+Number(plan.account_size).toLocaleString()+" account · "+Number(plan.price).toLocaleString("en-US",{style:"currency",currency:plan.currency||"USD",maximumFractionDigits:0})+" challenge fee.";
  panel.classList.add("open");statusBox.hidden=true;form.reset();
  panel.scrollIntoView({behavior:"smooth",block:"center"});
 }
 async function pollPayment(checkoutRequestId){
  for(let attempt=0;attempt<24;attempt++){
   await new Promise(resolve=>setTimeout(resolve,4000));
   const {data,error}=await supabaseClient.from("payments").select("payment_status,challenge_id").eq("checkout_request_id",checkoutRequestId).maybeSingle();
   if(error)throw error;
   if(data?.payment_status==="successful"){
    showStatus("Payment confirmed. Your challenge is being activated. Opening your trader dashboard…");
    setTimeout(()=>window.location.assign("dashboard.html"),1800);return;
   }
   if(data?.payment_status==="failed"){
    showStatus("M-Pesa did not confirm this payment. Please check the phone prompt or contact NEXUS support before trying again.",true);return;
   }
  }
  showStatus("Your payment is still being checked. Do not submit another request yet. Refresh your trader dashboard shortly to see the latest status.");
 }
 form.addEventListener("submit",async event=>{
  event.preventDefault();
  if(!selectedPlan)return;
  const phone=document.getElementById("mpesaPhone").value.trim();
  if(!/^(?:\+?254|0)(?:7|1)\d{8}$/.test(phone)){
   showStatus("Enter a valid Kenyan mobile number, for example 0712345678 or 254712345678.",true);return;
  }
  submit.disabled=true;submit.textContent="Sending request…";statusBox.hidden=true;
  try{
   const {data:{session},error:sessionError}=await supabaseClient.auth.getSession();
   if(sessionError)throw sessionError;
   if(!session){
    const returnTo="nexus-one.html?account_size="+encodeURIComponent(String(selectedPlan.account_size));
    window.location.assign("auth.html?return_to="+encodeURIComponent(returnTo));return;
   }
   const response=await fetch(SUPABASE_URL+"/functions/v1/mpesa-stk-push-v2",{
    method:"POST",
    headers:{"Content-Type":"application/json","apikey":SUPABASE_PUBLISHABLE_KEY,"Authorization":"Bearer "+session.access_token},
    body:JSON.stringify({plan_id:selectedPlan.id,phone_number:phone})
   });
   const result=await response.json().catch(()=>({}));
   if(!response.ok)throw new Error(result.error||result.message||"The M-Pesa request could not be started. Please try again.");
   const checkoutRequestId=result.checkoutRequestId||result.checkout_request_id;
   if(!checkoutRequestId)throw new Error("The STK request was sent, but the checkout reference was not returned. Do not submit again; check your dashboard or contact support.");
   showStatus("M-Pesa request sent. Check your phone and enter your M-Pesa PIN to approve the sandbox payment. We are waiting for confirmation…");
   submit.textContent="Waiting for payment…";
   await pollPayment(checkoutRequestId);
  }catch(error){
   showStatus(error.message||"We could not start the M-Pesa request. Please try again.",true);
  }finally{
   submit.disabled=false;submit.textContent="Continue to M-Pesa prompt";
  }
 });
 getActivePlans().then(plans=>{
  document.querySelectorAll(".account-card[data-account-size]").forEach(card=>{
   const size=Number(card.dataset.accountSize);
   const plan=plans.find(item=>Number(item.account_size)===size);
   const button=document.createElement("button");button.type="button";button.className="checkout-select";button.textContent="Select challenge";
   if(!plan){button.disabled=true;button.textContent="Unavailable";}
   else button.addEventListener("click",()=>openCheckout(plan));
   card.appendChild(button);
  });
  const selectedSize=new URLSearchParams(window.location.search).get("account_size");
  if(selectedSize){const plan=plans.find(item=>Number(item.account_size)===Number(selectedSize));if(plan)openCheckout(plan);}
 }).catch(error=>{
  const note=document.getElementById("selectedPlanNote");
  if(note){note.textContent="Challenge options could not be loaded. Please refresh the page.";note.classList.add("show");}
 });
}
