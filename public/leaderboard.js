// Shared leaderboard: Firebase Anonymous Auth + Cloud Firestore.
// The Firebase config is loaded from Firebase Hosting's reserved URL
// (/__/firebase/init.json), so no keys live in this repository.
// Only the player's nickname is stored – no personal data.

const SDK = 'https://www.gstatic.com/firebasejs/13.4.0';

let ready = null;

function init() {
  if (ready) return ready;
  ready = (async () => {
    const res = await fetch('/__/firebase/init.json');
    if (!res.ok) {
      Leaderboard.available = false;
      throw new Error('Firebase config not found (run on Firebase Hosting)');
    }
    const config = await res.json();
    const [{ initializeApp }, auth, fs] = await Promise.all([
      import(`${SDK}/firebase-app.js`),
      import(`${SDK}/firebase-auth.js`),
      import(`${SDK}/firebase-firestore.js`),
    ]);
    const app = initializeApp(config);
    const a = auth.getAuth(app);
    const { user } = await auth.signInAnonymously(a);
    Leaderboard.available = true;
    return { db: fs.getFirestore(app), fs, uid: user.uid };
  })();
  ready.catch(() => { ready = null; }); // allow retry later
  return ready;
}

const Leaderboard = {
  available: undefined,

  async submit({ name, score, level }) {
    const { db, fs, uid } = await init();
    await fs.addDoc(fs.collection(db, 'scores'), {
      uid,
      name: String(name).trim().slice(0, 16),
      score: Math.floor(score),
      level: Math.floor(level),
      createdAt: fs.serverTimestamp(),
    });
  },

  async top(n = 10) {
    const { db, fs } = await init();
    const q = fs.query(fs.collection(db, 'scores'), fs.orderBy('score', 'desc'), fs.limit(n));
    const snap = await fs.getDocs(q);
    return snap.docs.map((d) => ({ name: d.get('name'), score: d.get('score') }));
  },
};

window.Leaderboard = Leaderboard;
