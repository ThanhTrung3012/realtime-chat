import { initializeApp } from 
"https://www.gstatic.com/firebasejs/10.7.1/firebase-app.js";

import {
  getFirestore,
  collection,
  addDoc,
  onSnapshot,
  query,
  orderBy,
  doc,
  getDoc,
  setDoc
} from 
"https://www.gstatic.com/firebasejs/10.7.1/firebase-firestore.js";

import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  onAuthStateChanged,
  signOut
} from
"https://www.gstatic.com/firebasejs/10.7.1/firebase-auth.js";

import {
  getStorage,
  ref,
  uploadBytes,
  getDownloadURL
} from
"https://www.gstatic.com/firebasejs/10.7.1/firebase-storage.js";


// ================= FIREBASE CONFIG =================
const firebaseConfig = {
  apiKey: "AIzaSyBtllvgwM5NKqLzVK4DlLG5b7O4MIJHXvg",
  authDomain: "realtime-chat-80ffb.firebaseapp.com",
  projectId: "realtime-chat-80ffb",
  storageBucket: "realtime-chat-80ffb.firebasestorage.app",
  messagingSenderId: "609455165412",
  appId: "1:609455165412:web:0c0da98015bab631e001f1",
};

const app = initializeApp(firebaseConfig);
const db = getFirestore(app);
const auth = getAuth(app);
const storage = getStorage(app);
const provider = new GoogleAuthProvider();


// ================= DOM =================
const usersDiv = document.getElementById("users");
const messagesDiv = document.getElementById("messages");
const chatHeader = document.getElementById("chatHeader");
const messageInput = document.getElementById("messageInput");
const sendBtn = document.getElementById("sendBtn");
const imageBtn = document.getElementById("imageBtn");
const imageInput = document.getElementById("imageInput");
const searchInput = document.getElementById("searchInput");

const googleLoginBtn = document.getElementById("googleLoginBtn");
const logoutBtn = document.getElementById("logoutBtn");
const currentUserDiv = document.getElementById("currentUser");


// ================= GLOBAL =================
let unsubscribeMessages = null;
let selectedUserId = null;
let selectedUserName = "";

let currentUserId = null;
let currentUserName = "";
let isSending = false;

let allUsers = [];


// ================= LOGIN GOOGLE =================
googleLoginBtn.addEventListener("click", async () => {
  try {
    await signInWithPopup(auth, provider);
  } catch (err) {
    console.error(err);
    alert("Đăng nhập Google thất bại!");
  }
});

logoutBtn.addEventListener("click", async () => {
  await signOut(auth);
});


// ================= AUTH STATE =================
onAuthStateChanged(auth, async (user) => {
  if (!user) {
    currentUserId = null;
    currentUserDiv.innerHTML = `<i class="fas fa-user-circle"></i> Chưa đăng nhập`;
    googleLoginBtn.style.display = "flex";
    logoutBtn.style.display = "none";
    usersDiv.innerHTML = "";
    messagesDiv.innerHTML = "";
    return;
  }

  currentUserId = user.uid;
  currentUserName = user.displayName;
  
  // Hide login button and show logout button
  googleLoginBtn.style.display = "none";
  logoutBtn.style.display = "flex";
  
  // Display current user with avatar
  const userAvatar = user.photoURL || "https://ui-avatars.com/api/?name=" + encodeURIComponent(user.displayName);
  currentUserDiv.innerHTML = `
    <img class="current-user-avatar" src="${userAvatar}" alt="${user.displayName}">
    <span>${user.displayName}</span>
  `;

  // Lưu user vào Firestore nếu chưa tồn tại
  const userRef = doc(db, "users", user.uid);
  const snap = await getDoc(userRef);

  if (!snap.exists()) {
    await setDoc(userRef, {
      name: user.displayName,
      email: user.email,
      avatar: user.photoURL
    });
  }

  loadUsers();
});


// ================= LOAD USERS =================
function loadUsers() {
  onSnapshot(collection(db, "users"), (snapshot) => {
    allUsers = [];
    
    snapshot.forEach(docSnap => {
      if (docSnap.id === currentUserId) return;
      
      const user = docSnap.data();
      allUsers.push({
        id: docSnap.id,
        name: user.name,
        avatar: user.avatar,
        email: user.email
      });
    });
    
    displayUsers(allUsers);
  });
}

// ================= DISPLAY USERS =================
function displayUsers(users) {
  usersDiv.innerHTML = "";
  
  if (users.length === 0) {
    usersDiv.innerHTML = '<div class="no-users">Không tìm thấy người dùng</div>';
    return;
  }

  users.forEach(user => {
    const div = document.createElement("div");
    div.className = "user";

    // Create avatar element
    const avatar = document.createElement("img");
    avatar.className = "user-avatar-img";
    avatar.src = user.avatar || "https://ui-avatars.com/api/?name=" + encodeURIComponent(user.name);
    avatar.alt = user.name;

    // Create name element
    const nameSpan = document.createElement("span");
    nameSpan.className = "user-name";
    nameSpan.innerText = user.name;

    div.appendChild(avatar);
    div.appendChild(nameSpan);

    div.onclick = () => {
      // Remove active class from all users
      document.querySelectorAll(".user").forEach(u => u.classList.remove("active"));
      // Add active class to selected user
      div.classList.add("active");
      
      selectedUserId = user.id;
      selectedUserName = user.name;
      
      // Update chat header with avatar and name
      const headerContent = document.querySelector(".header-content");
      headerContent.innerHTML = `
        <img class="user-avatar-img" src="${user.avatar || "https://ui-avatars.com/api/?name=" + encodeURIComponent(user.name)}" alt="${user.name}">
        <div>
          <div class="chat-user-name">${user.name}</div>
          <div class="chat-user-status">Đang hoạt động</div>
        </div>
      `;
      
      loadMessages();
    };

    usersDiv.appendChild(div);
  });
}

// ================= SEARCH USERS =================
searchInput.addEventListener("input", (e) => {
  const searchTerm = e.target.value.toLowerCase().trim();
  
  if (searchTerm === "") {
    displayUsers(allUsers);
  } else {
    const filteredUsers = allUsers.filter(user =>
      user.name.toLowerCase().includes(searchTerm)
    );
    displayUsers(filteredUsers);
  }
});


// ================= SEND MESSAGE =================
async function sendMessage() {
  if (isSending) return;
  if (!currentUserId || !selectedUserId) return;

  const text = messageInput.value.trim();
  if (!text) return;

  isSending = true;

  await addDoc(collection(db, "messages"), {
    type: "text",
    content: text,
    senderId: currentUserId,
    senderName: currentUserName,
    receiverId: selectedUserId,
    createdAt: new Date()
  });

  messageInput.value = "";
  isSending = false;
}

// ================= SEND IMAGE =================
async function sendImage(file) {
  if (!currentUserId || !selectedUserId) {
    alert("Vui lòng chọn người để chat!");
    return;
  }
  
  if (isSending) return;
  if (!file) return;

  isSending = true;

  try {
    console.log("=== IMAGE UPLOAD START ===");
    console.log("File:", file.name, "Size:", file.size, "Type:", file.type);
    
    // Convert file to base64
    const reader = new FileReader();
    
    reader.onload = async (e) => {
      try {
        const base64String = e.target.result;
        console.log("✓ Converted to base64, length:", base64String.length);
        
        // Save to Firestore
        console.log("Saving to Firestore...");
        const docRef = await addDoc(collection(db, "messages"), {
          type: "image",
          content: base64String,
          fileName: file.name,
          fileType: file.type,
          senderId: currentUserId,
          senderName: currentUserName,
          receiverId: selectedUserId,
          createdAt: new Date()
        });
        
        console.log("✓ Message saved to Firestore:", docRef.id);
        console.log("=== IMAGE UPLOAD SUCCESS ===");
        isSending = false;
      } catch (err) {
        console.error("❌ ERROR:", err);
        alert("❌ Lỗi: " + err.message);
        isSending = false;
      }
    };
    
    reader.onerror = (err) => {
      console.error("❌ FileReader ERROR:", err);
      alert("❌ Lỗi đọc file: " + err.message);
      isSending = false;
    };
    
    reader.readAsDataURL(file);
  } catch (err) {
    console.error("❌ ERROR:", err);
    alert("❌ Lỗi: " + err.message);
    isSending = false;
  }
}

// ================= RECORD VOICE =================
// Removed - voice feature deleted

// ================= IMAGE INPUT =================
imageBtn.addEventListener("click", () => {
  imageInput.click();
});

imageInput.addEventListener("change", (e) => {
  const file = e.target.files[0];
  if (file) {
    sendImage(file);
    imageInput.value = "";
  }
});


// ================= LOAD MESSAGES =================
function loadMessages() {

  if (unsubscribeMessages) unsubscribeMessages();

  const q = query(collection(db, "messages"), orderBy("createdAt", "asc"));

  unsubscribeMessages = onSnapshot(q, (snapshot) => {
    messagesDiv.innerHTML = "";

    snapshot.forEach(docSnap => {
      const msg = docSnap.data();

      const isConversation =
        (msg.senderId === currentUserId && msg.receiverId === selectedUserId) ||
        (msg.senderId === selectedUserId && msg.receiverId === currentUserId);

      if (!isConversation) return;

      const div = document.createElement("div");
      div.className = "msg";

      if (msg.senderId === currentUserId) {
        div.classList.add("me");
      }

      // Handle different message types
      if (msg.type === "text") {
        div.innerText = msg.content;
      } else if (msg.type === "image") {
        const img = document.createElement("img");
        img.src = msg.content;
        img.className = "msg-image";
        img.style.maxWidth = "100%";
        img.style.borderRadius = "8px";
        div.appendChild(img);
      }

      messagesDiv.appendChild(div);
    });

    messagesDiv.scrollTop = messagesDiv.scrollHeight;
  });
}


// ================= EVENTS =================
sendBtn.addEventListener("click", sendMessage);

messageInput.addEventListener("keydown", (e) => {
  if (e.key === "Enter") {
    e.preventDefault();
    sendMessage();
  }
});
