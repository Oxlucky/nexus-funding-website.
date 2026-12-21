const SUPABASE_URL = "https://envtjllyrktyuhqazqmo.supabase.co";
const SUPABASE_PUBLISHABLE_KEY = "sb_publishable_WUPyeknbVARFOtlrql4TMA_mMaGmlMU";
const client = window.supabase.createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY);
const form = document.getElementById("authForm");
const loginTab = document.getElementById("loginTab");
const signupTab = document.getElementById("signupTab");
const nameField = document.getElementById("nameField");
const fullName = document.getElementById("fullName");
const heading = document.getElementById("heading");
const intro = document.getElementById("intro");
const submitButton = document.getElementById("submitButton");
const message = document.getElementById("message");
let mode = "login";
function showMessage(text, error=false){message.textContent=text;message.classList.toggle("error",error);message.style.display="block";}
function setMode(next){
 mode=next;message.style.display="none";
 const signup=mode==="signup";
 loginTab.classList.toggle("active",!signup);signupTab.classList.toggle("active",signup);
 nameField.hidden=!signup;fullName.required=signup;
 heading.textContent=signup?"Create your trader account.":"Welcome back.";
 intro.textContent=signup?"Register with your name and email to create your NEXUS FUNDING account.":"Sign in to access your NEXUS FUNDING trader account.";
 submitButton.textContent=signup?"Create account":"Login securely";
 document.getElementById("password").autocomplete=signup?"new-password":"current-password";
}
loginTab.addEventListener("click",()=>setMode("login"));
signupTab.addEventListener("click",()=>setMode("signup"));
form.addEventListener("submit",async event=>{
 event.preventDefault();message.style.display="none";submitButton.disabled=true;
 try{
  const email=document.getElementById("email").value.trim();
  const password=document.getElementById("password").value;
  if(mode==="signup"){
   const {data,error}=await client.auth.signUp({email,password,options:{data:{full_name:fullName.value.trim()},emailRedirectTo:window.location.origin+"/auth.html"}});
   if(error) throw error;
   if(data.session) showMessage("Your account has been created and you are signed in. The trader dashboard is the next development step.");
   else showMessage("Registration received. Check your email for a verification link, then return here to log in.");
   form.reset();
  }else{
   const {data,error}=await client.auth.signInWithPassword({email,password});
   if(error) throw error;
   showMessage("You are signed in successfully. The secure trader dashboard is being built; your account is not yet linked to a challenge.");
   form.reset();
  }
 }catch(error){showMessage(error.message||"We could not complete that request. Please try again.",true);}
 finally{submitButton.disabled=false;}
});