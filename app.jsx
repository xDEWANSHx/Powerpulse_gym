const { useState, useEffect, createContext, useContext } = React;

// --- Global State Context (Firebase Ready) ---
const AppContext = createContext();

const AppProvider = ({ children }) => {
    // Shared State - Firebase Connected
    const [members, setMembers] = useState([]);
    
    useEffect(() => {
        const fetchFirebaseData = async () => {
            if (window.db && window.collection && window.getDocs) {
                try {
                    const querySnapshot = await window.getDocs(window.collection(window.db, "members"));
                    const realMembers = [];
                    querySnapshot.forEach((doc) => {
                        realMembers.push({ id: doc.id, ...doc.data() });
                    });
                    setMembers(realMembers);
                } catch (error) {
                    console.error("Data fetch karne me error: ", error);
                }
            } else {
                setTimeout(fetchFirebaseData, 1000);
            }
        };
        fetchFirebaseData();
    }, []);
    const [slotRequests, setSlotRequests] = useState([]);
    
    // Auth State: null | { role: 'ADMIN' } | { role: 'MEMBER', data: Object }
    const [currentUser, setCurrentUser] = useState(null);

    const login = async (identifier, password) => {
        if (identifier === 'admin' && password === 'admin') {
            setCurrentUser({ role: 'ADMIN' });
            return true;
        }

        const member = members.find(m => 
            (m.phone === identifier || m.memberId === identifier) && m.password === password
        );
        if (member) {
            setCurrentUser({ role: 'MEMBER', data: member });
            return true;
        }
        return false;
    };

    const loginWithGoogle = async () => {
        try {
            if (window.firebaseAuth && window.firebaseAuth.auth) {
                const result = await window.firebaseAuth.signInWithPopup(window.firebaseAuth.auth, window.firebaseAuth.provider);
                const user = result.user;
                // Check if member exists, otherwise create
                let member = members.find(m => m.email === user.email);
                if (!member) {
                    member = {
                        id: Date.now(),
                        memberId: 'PPG-' + Math.floor(1000 + Math.random() * 9000),
                        name: user.displayName,
                        phone: user.phoneNumber || "Not provided",
                        email: user.email,
                        plan: "Pending Plan",
                        status: "Pending",
                        joinDate: new Date().toISOString().split('T')[0],
                        slot: "Morning 6AM"
                    };
                    setMembers([member, ...members]);
                    try {
                        if (window.addDoc) await window.addDoc(window.collection(window.db, "members"), member);
                    } catch(e) { console.error("Firebase save user error:", e); }
                }
                setCurrentUser({ role: 'MEMBER', data: member });
                return true;
            } else {
                throw new Error("Firebase Auth not properly loaded");
            }
        } catch (error) {
            console.error("Google Auth failed:", error);
            alert("Firebase Google Login Failed!\n\nReason: " + error.message + "\n\n(Tip: Ensure you enabled 'Google' as a Sign-in method in Firebase Console and your current URL is whitelisted.)");
            return false;
        }
    };

    const logout = () => {
        setCurrentUser(null);
        window.location.hash = '#/';
    };

    const addPayment = (user) => {
        const newMemberId = 'PPG-' + Math.floor(1000 + Math.random() * 9000);
        const newMember = {
            id: Date.now(),
            memberId: newMemberId,
            name: user.name,
            phone: user.phone,
            password: user.password,
            email: user.email,
            address: user.address,
            age: user.age,
            plan: user.plan,
            status: "Paid",
            joinDate: new Date().toISOString().split('T')[0],
            slot: user.slot || "Morning 6AM"
        };
        setMembers([newMember, ...members]);
        try {
            if (window.addDoc) window.addDoc(window.collection(window.db, "members"), newMember);
        } catch(e) { console.error("Firebase save member error:", e); }
        return newMemberId; // Return so the modal can show it
    };

    const requestSlotChange = (memberId, newSlot) => {
        const member = members.find(m => m.id === memberId);
        if (member) {
            setSlotRequests([...slotRequests, { id: Date.now(), memberName: member.name, requestedSlot: newSlot, status: "Pending", memberId }]);
        }
    };

    const resolveSlotRequest = (reqId, approved) => {
        const req = slotRequests.find(r => r.id === reqId);
        if (req && approved) {
            setMembers(members.map(m => m.id === req.memberId ? { ...m, slot: req.requestedSlot } : m));
            if(currentUser?.data?.id === req.memberId) {
                 setCurrentUser({ role: 'MEMBER', data: { ...currentUser.data, slot: req.requestedSlot } });
            }
        }
        setSlotRequests(slotRequests.filter(r => r.id !== reqId));
    };

    const metrics = {
        totalActive: members.length,
        revenueThisMonth: members.filter(m => m.status === "Paid").reduce((acc, curr) => {
            const priceMatch = curr.plan.match(/(\d+)\s*Rs/i);
            return acc + (priceMatch ? parseInt(priceMatch[1]) : 0);
        }, 0),
        pendingPayments: members.filter(m => m.status === "Pending" || m.status === "Overdue").length
    };

    return (
        <AppContext.Provider value={{ members, addPayment, metrics, currentUser, login, loginWithGoogle, logout, requestSlotChange, slotRequests, resolveSlotRequest }}>
            {children}
        </AppContext.Provider>
    );
};

const useAppContext = () => useContext(AppContext);

// --- Icons ---
const ZapIcon = ({className = "w-6 h-6"}) => (
    <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" />
    </svg>
);
const MapPinIcon = () => (
    <svg className="w-6 h-6 text-neon-green" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z" />
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 11a3 3 0 11-6 0 3 3 0 016 0z" />
    </svg>
);
const ClockIcon = () => (
    <svg className="w-6 h-6 text-neon-yellow" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
    </svg>
);
const CheckIcon = () => (
    <svg className="w-5 h-5 text-neon-green mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
    </svg>
);
const UserIcon = () => (
    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
    </svg>
);
const ChatIcon = () => (
    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 10h.01M12 10h.01M16 10h.01M9 16H5a2 2 0 01-2-2V6a2 2 0 012-2h14a2 2 0 012 2v8a2 2 0 01-2 2h-5l-5 5v-5z" />
    </svg>
);
const GoogleIcon = () => (
    <svg className="w-5 h-5 mr-3" viewBox="0 0 24 24" fill="currentColor">
         <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" fill="#4285F4"/>
         <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853"/>
         <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" fill="#FBBC05"/>
         <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335"/>
    </svg>
);

// --- Public Components ---

const Navbar = () => (
    <nav className="fixed w-full top-0 z-50 glass">
        <div className="max-w-7xl mx-auto px-6 py-4 flex justify-between items-center">
            <div className="flex items-center space-x-2">
                <ZapIcon className="w-6 h-6 text-neon-yellow" />
                <span className="text-2xl font-display font-bold tracking-wider text-white bg-clip-text text-transparent bg-gradient-to-r from-white to-gray-400">
                    POWER <span className="text-neon-yellow">PULSE</span>
                </span>
            </div>
            <div className="hidden md:flex space-x-8 text-sm font-medium text-gray-300 items-center">
                <a href="#about" className="hover:text-neon-yellow transition">About</a>
                <a href="#gallery" className="hover:text-neon-yellow transition">Gallery</a>
                <a href="#pricing" className="hover:text-neon-yellow transition">Plans</a>
                <a href="#pricing" className="px-5 py-2 bg-neon-yellow text-black font-bold uppercase tracking-wide hover:shadow-[0_0_15px_#fadb05] rounded transition border border-neon-yellow">
                    Sign Up
                </a>
                <a href="#/login" className="px-4 py-2 bg-white/5 text-white border border-white/20 hover:bg-white/10 rounded transition flex items-center gap-2">
                    <UserIcon /> Login
                </a>
            </div>
        </div>
    </nav>
);

const Hero = () => {
    return (
        <section className="relative pt-32 pb-20 md:pt-48 md:pb-32 px-6 flex items-center min-h-[90vh] overflow-hidden">
            {/* Real Local Background Image */}
            <div className="absolute inset-0 z-0">
                <img 
                    src="images/hulk.jpg" 
                    alt="Hulk Mural" 
                    className="w-full h-full object-cover grayscale mix-blend-luminosity opacity-40"
                    onError={(e) => { e.target.src="https://images.unsplash.com/photo-1534438327276-14e5300c3a48?q=80&w=1470&auto=format&fit=crop"; }}
                />
                <div className="absolute inset-0 bg-gradient-to-b from-dark-900/90 via-dark-900/60 to-dark-900"></div>
            </div>
            
            <div className="max-w-7xl mx-auto relative z-10 w-full grid md:grid-cols-2 gap-12 items-center">
                <div className="animate-fade-in">
                    <div className="inline-block px-3 py-1 mb-4 border border-neon-green/50 bg-neon-green/20 text-neon-green rounded-full text-sm font-bold tracking-wide uppercase backdrop-blur-md">
                        ⭐ Rated Best Gym in Ambikapur
                    </div>
                    <h1 className="text-5xl md:text-7xl font-display font-bold uppercase leading-tight mb-6">
                        Ignite Your <br />
                        <span className="text-gradient">True Beast Mode</span>
                    </h1>
                    <p className="text-gray-300 text-lg md:text-xl mb-10 max-w-lg drop-shadow-lg">
                        Train under our iconic Beast-mode Hulk mural. Featuring pro-grade neon yellow equipment and electric green turf power racks.
                    </p>
                    <div className="flex flex-wrap gap-4">
                        <a href="#pricing" className="px-8 py-4 bg-neon-yellow text-black font-bold uppercase tracking-wider rounded border border-neon-yellow hover:scale-105 hover:shadow-[0_0_30px_#fadb05] transition-all duration-300">
                            Join The Pulse
                        </a>
                    </div>
                </div>
                
                <div className="relative animate-slide-up group">
                    <div className="aspect-[4/5] rounded-2xl overflow-hidden glass border-white/10 p-2 shadow-2xl transition duration-500 group-hover:border-neon-yellow/40">
                        <img 
                            src="images/floor.jpg" 
                            alt="Gym Floor" 
                            className="w-full h-full rounded-xl object-cover grayscale brightness-75 group-hover:grayscale-0 group-hover:brightness-100 transition-all duration-700"
                            onError={(e) => { e.target.src="https://images.unsplash.com/photo-1540497077202-7c8a3999166f?q=80&w=1470&auto=format&fit=crop"; }}
                        />
                    </div>
                </div>
            </div>
        </section>
    );
};

const InfoSection = () => (
    <section id="about" className="py-20 bg-dark-800 border-y border-white/5 mx-auto relative overflow-hidden">
        <div className="max-w-7xl mx-auto px-6 grid md:grid-cols-2 gap-12 relative z-10">
            <div className="flex items-start space-x-6 glass p-8 rounded-2xl group hover:border-neon-green/50 hover:-translate-y-1 transition-all duration-300">
                <div className="p-4 rounded-full bg-neon-green/10 group-hover:bg-neon-green/30 transition-colors">
                    <MapPinIcon />
                </div>
                <div>
                    <h3 className="text-2xl font-display font-bold mb-2 text-neon-green">Location</h3>
                    <p className="text-gray-300 leading-relaxed">Front Of New Panchamritam<br />Old Bus Stand Rd<br />Ambikapur, Chhattisgarh 497001</p>
                </div>
            </div>
            
            <div className="flex items-start space-x-6 glass p-8 rounded-2xl group hover:border-neon-yellow/50 hover:-translate-y-1 transition-all duration-300">
                <div className="p-4 rounded-full bg-neon-yellow/10 group-hover:bg-neon-yellow/30 transition-colors">
                    <ClockIcon />
                </div>
                <div>
                    <h3 className="text-2xl font-display font-bold mb-2 text-neon-yellow">Operating Hours</h3>
                    <p className="text-gray-300">Monday - Saturday</p>
                    <div className="mt-2 space-y-1 text-white font-medium">
                        <p>Morning: 6:00 AM - 10:00 AM</p>
                        <p>Evening: 5:00 PM - 10:00 PM</p>
                    </div>
                </div>
            </div>
        </div>
    </section>
);

const PhotoGallery = () => {
    const photos = ["images/hulk.jpg", "images/machine.jpg", "images/studio.jpg"];
    const backupPhotos = [
        "https://images.unsplash.com/photo-1534438327276-14e5300c3a48?q=80&w=1470&auto=format&fit=crop",
        "https://images.unsplash.com/photo-1571019614242-c5c5dee9f50b?q=80&w=1470&auto=format&fit=crop",
        "https://images.unsplash.com/photo-1570829460005-c840387bb1ea?q=80&w=1470&auto=format&fit=crop"
    ];

    return (
        <section id="gallery" className="py-24 px-6 max-w-7xl mx-auto">
            <div className="text-center mb-16">
                <h2 className="text-4xl font-display font-bold mb-4">Inside <span className="text-gradient">The Zone</span></h2>
                <p className="text-gray-400">100% real interior photos from our Google Maps gallery.</p>
            </div>
            <div className="grid md:grid-cols-3 gap-6">
                {photos.map((src, i) => (
                    <div key={i} className="aspect-square rounded-xl overflow-hidden glass p-2 group bg-dark-800">
                        <img 
                            src={src} 
                            onError={(e) => { e.target.src=backupPhotos[i]; }}
                            className="w-full h-full object-cover rounded-lg filter grayscale contrast-125 group-hover:grayscale-0 group-hover:contrast-100 transition-all duration-500 transform group-hover:scale-105 cursor-pointer"
                        />
                    </div>
                ))}
            </div>
        </section>
    );
};

const Pricing = ({ onSelectPlan }) => {
    const plans = [
        { name: "1 Month", price: "1200", features: ["Full Access to All Zones (Cardio, Workout, Zumba)", "All Weights & Cable Machinery", "Friendly Trainer Assistance", "Separate Men & Women Dressing Rooms", "TV, Lockers & Hot Bath", "Arm Wrestling Bench & Balcony"], color: "white" },
        { name: "3 Months", price: "3000", popular: true, features: ["Full Access to All Zones (Cardio, Workout, Zumba)", "All Weights & Cable Machinery", "Friendly Trainer Assistance", "Separate Men & Women Dressing Rooms", "TV, Lockers & Hot Bath", "Arm Wrestling Bench & Balcony"], color: "neon-yellow" },
        { name: "6 Months", price: "5000", features: ["Full Access to All Zones (Cardio, Workout, Zumba)", "All Weights & Cable Machinery", "Friendly Trainer Assistance", "Separate Men & Women Dressing Rooms", "TV, Lockers & Hot Bath", "Arm Wrestling Bench & Balcony"], color: "neon-green" }
    ];

    return (
        <section id="pricing" className="py-24 px-6 max-w-7xl mx-auto border-t border-white/5">
            <div className="text-center mb-16">
                <h2 className="text-4xl md:text-5xl font-display font-bold mb-4">Choose Your <span className="text-gradient">Power</span></h2>
                <p className="text-gray-400 max-w-2xl mx-auto text-lg">No hidden fees. All plans include 100% access to all gym facilities and machinery.</p>
            </div>
            
            <div className="grid md:grid-cols-3 gap-8">
                {plans.map(plan => (
                    <div key={plan.name} className={`relative p-8 rounded-2xl flex flex-col group transition-all duration-300 ${plan.popular ? 'glass-neon transform md:-translate-y-4' : 'glass hover:-translate-y-2 hover:border-white/20'}`}>
                        {plan.popular && (
                            <div className="absolute top-0 left-1/2 -translate-x-1/2 -translate-y-1/2 bg-neon-yellow text-black text-xs font-bold px-4 py-1.5 rounded-full uppercase tracking-wider shadow-[0_0_15px_#fadb05]">
                                Most Popular (Save 600 Rs)
                            </div>
                        )}
                        <h3 className="text-2xl font-display font-bold mb-2">{plan.name}</h3>
                        <div className="mb-6">
                            <span className="text-5xl font-bold text-white">{plan.price}</span>
                            <span className="text-gray-400"> Rs</span>
                        </div>
                        <ul className="space-y-4 flex-grow mb-8">
                            {plan.features.map(f => (
                                <li key={f} className="flex items-start text-gray-300 text-sm">
                                    <CheckIcon /> <span>{f}</span>
                                </li>
                            ))}
                        </ul>
                        <button onClick={() => onSelectPlan(`${plan.name} (${plan.price} Rs)`)}
                            className={`w-full py-4 rounded font-bold uppercase tracking-wider transition-all duration-300 
                            ${plan.popular ? 'bg-neon-yellow text-black hover:shadow-[0_0_20px_#fadb05]' : 'bg-white/5 border border-white/10 hover:bg-white/10 hover:border-neon-yellow/50'}`}>
                            Select Plan
                        </button>
                    </div>
                ))}
            </div>
        </section>
    );
};

const CheckoutModal = ({ plan, onClose, onSubmit }) => {
    const { loginWithGoogle } = useAppContext();
    const [formData, setFormData] = useState({ name: '', age: '', phone: '', email: '', address: '', password: '', slot: '' });
    const [submitting, setSubmitting] = useState(false);
    const [successId, setSuccessId] = useState(null);

    if (!plan && !successId) return null;

    const handleSubmit = (e) => {
        e.preventDefault();
        setSubmitting(true);
        setTimeout(() => {
            const memberId = onSubmit({ ...formData, plan });
            setSubmitting(false);
            setSuccessId(memberId);
        }, 1500);
    };
    
    const handleGoogle = async () => {
        const success = await loginWithGoogle();
        if(success) {
            window.location.hash = '#/dashboard';
        }
    }

    return (
        <div className="fixed inset-0 z-[100] modal-backdrop flex items-center justify-center p-4 overflow-y-auto">
            <div className="fixed inset-0" onClick={() => !submitting && !successId && onClose()} />
            <div className="relative w-full max-w-2xl glass-neon rounded-2xl p-8 animate-slide-up border border-neon-yellow/30 shadow-2xl my-8">
                <button onClick={onClose} className="absolute top-4 right-4 text-gray-400 hover:text-white pb-1 w-8 h-8 rounded-full bg-white/5 flex items-center justify-center">
                    &times;
                </button>
                {successId ? (
                    <div className="text-center py-8">
                        <div className="w-20 h-20 bg-neon-yellow/20 rounded-full flex items-center justify-center mx-auto mb-6 border border-neon-yellow/50 shadow-[0_0_20px_#fadb05]">
                            <svg className="w-10 h-10 text-neon-yellow" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7"/></svg>
                        </div>
                        <h3 className="text-3xl font-display font-bold mb-2">Welcome to the Pulse!</h3>
                        <p className="text-gray-300 mb-6">Your payment was successful and profile created.</p>
                        <div className="inline-block bg-dark-900 border border-white/20 rounded-lg p-6 mb-8 text-left">
                            <p className="text-sm text-gray-400 mb-1">Your Unique Membership ID:</p>
                            <p className="text-3xl font-mono text-neon-yellow font-bold tracking-widest">{successId}</p>
                            <p className="text-xs text-red-400 mt-2">Save this ID! You need it to log in.</p>
                        </div>
                        <br/>
                        <button onClick={() => window.location.hash = '#/login'} className="px-8 py-3 bg-neon-yellow text-black font-bold uppercase rounded hover:shadow-[0_0_15px_#fadb05] transition-all">
                            Go to Login
                        </button>
                    </div>
                ) : (
                    <>
                        <h3 className="text-3xl font-display font-bold mb-2">Member Registration</h3>
                        <p className="text-gray-400 mb-6 border-b border-white/10 pb-4">
                            Selected Plan: <span className="text-neon-yellow font-bold">{plan}</span>
                        </p>
                        
                        <div className="mb-6">
                             <button onClick={handleGoogle} type="button" className="w-full bg-white text-gray-800 font-medium rounded py-3 flex items-center justify-center hover:bg-gray-100 transition shadow-lg">
                                 <GoogleIcon /> Connect with Google (Auto Sign-In)
                             </button>
                             <div className="flex items-center my-6">
                                 <div className="flex-grow border-t border-white/10"></div>
                                 <span className="px-4 text-gray-500 text-sm">OR FILL DETAILS</span>
                                 <div className="flex-grow border-t border-white/10"></div>
                             </div>
                        </div>

                        <form onSubmit={handleSubmit} className="space-y-4">
                            <div className="grid grid-cols-2 gap-4">
                                <div>
                                    <label className="block text-sm font-medium text-gray-400 mb-1">Full Name</label>
                                    <input required type="text" className="w-full bg-dark-900/50 border border-white/10 rounded px-4 py-3 text-white outline-none focus:border-neon-yellow transition-colors"
                                        value={formData.name} onChange={e => setFormData({...formData, name: e.target.value})} />
                                </div>
                                <div>
                                    <label className="block text-sm font-medium text-gray-400 mb-1">Age</label>
                                    <input required type="number" className="w-full bg-dark-900/50 border border-white/10 rounded px-4 py-3 text-white outline-none focus:border-neon-yellow transition-colors"
                                        value={formData.age} onChange={e => setFormData({...formData, age: e.target.value})} />
                                </div>
                            </div>
                            <div className="grid grid-cols-2 gap-4">
                                <div>
                                    <label className="block text-sm font-medium text-gray-400 mb-1">Phone Number</label>
                                    <input required type="tel" className="w-full bg-dark-900/50 border border-white/10 rounded px-4 py-3 text-white outline-none focus:border-neon-yellow transition-colors"
                                        value={formData.phone} onChange={e => setFormData({...formData, phone: e.target.value})} />
                                </div>
                                <div>
                                    <label className="block text-sm font-medium text-gray-400 mb-1">Email Address</label>
                                    <input required type="email" className="w-full bg-dark-900/50 border border-white/10 rounded px-4 py-3 text-white outline-none focus:border-neon-yellow transition-colors"
                                        value={formData.email} onChange={e => setFormData({...formData, email: e.target.value})} />
                                </div>
                            </div>
                            <div>
                                <label className="block text-sm font-medium text-gray-400 mb-1">Physical Address</label>
                                <textarea required rows="2" className="w-full bg-dark-900/50 border border-white/10 rounded px-4 py-3 text-white outline-none focus:border-neon-yellow transition-colors resize-none"
                                    value={formData.address} onChange={e => setFormData({...formData, address: e.target.value})}></textarea>
                            </div>
                            <div>
                                <label className="block text-sm font-medium text-gray-400 mb-1">Create Password (for login later)</label>
                                <input required type="password" minLength="6" className="w-full bg-dark-900/50 border border-white/10 rounded px-4 py-3 text-white outline-none focus:border-neon-yellow transition-colors"
                                    value={formData.password} onChange={e => setFormData({...formData, password: e.target.value})} />
                            </div>
                            <div>
                                <label className="block text-sm font-medium text-gray-400 mb-1">Preferred Training Slot</label>
                                <select required className="w-full bg-dark-900/50 border border-white/10 rounded px-4 py-3 text-white outline-none focus:border-neon-yellow transition-colors"
                                    value={formData.slot} onChange={e => setFormData({...formData, slot: e.target.value})}>
                                    <option value="" disabled>Choose your time...</option>
                                    <option value="Morning 6:00 AM">Morning 6:00 AM</option>
                                    <option value="Morning 8:00 AM">Morning 8:00 AM</option>
                                    <option value="Evening 5:00 PM">Evening 5:00 PM</option>
                                    <option value="Evening 7:00 PM">Evening 7:00 PM</option>
                                </select>
                            </div>
                            <div className="pt-4">
                                <button type="submit" disabled={submitting}
                                    className="w-full py-4 bg-neon-yellow text-black font-bold uppercase tracking-wider rounded hover:shadow-[0_0_15px_#fadb05] transition-all disabled:opacity-50 flex justify-center items-center">
                                    {submitting ? 'Processing...' : 'Pay & Generate ID'}
                                </button>
                            </div>
                        </form>
                    </>
                )}
            </div>
        </div>
    );
};

const LandingPage = () => {
    const [selectedPlan, setSelectedPlan] = useState(null);
    const { addPayment } = useAppContext();

    return (
        <div className="min-h-screen bg-dark-900 text-white font-sans">
            <Navbar />
            <main>
                <Hero />
                <PhotoGallery />
                <InfoSection />
                <Pricing onSelectPlan={setSelectedPlan} />
            </main>
            <CheckoutModal plan={selectedPlan} onClose={() => setSelectedPlan(null)} onSubmit={addPayment} />
        </div>
    );
};

// --- Authentication View ---

const LoginPage = () => {
    const [identifier, setIdentifier] = useState('');
    const [password, setPassword] = useState('');
    const [error, setError] = useState('');
    const { login, loginWithGoogle } = useAppContext();

    const handleSubmit = async (e) => {
        e.preventDefault();
        const success = await login(identifier, password);
        if (success) {
            window.location.hash = identifier === 'admin' ? '#/admin' : '#/dashboard';
        } else {
            setError("Invalid credentials. Please check your Membership ID / Phone / Password.");
        }
    };
    
    const handleGoogle = async () => {
        const success = await loginWithGoogle();
        if(success) {
            window.location.hash = '#/dashboard';
        } else {
             setError("Google authentication failed.");
        }
    }

    return (
        <div className="min-h-screen bg-dark-900 text-white flex flex-col items-center justify-center p-6 bg-grid-pattern relative">
             <a href="#/" className="absolute top-6 left-6 text-gray-400 hover:text-white flex items-center gap-2">
                &larr; Back to Site
             </a>
             <div className="glass p-10 rounded-2xl w-full max-w-md border border-neon-yellow/30 shadow-[0_0_50px_rgba(250,219,5,0.1)] z-10">
                <div className="text-center mb-6">
                    <ZapIcon className="mx-auto w-10 h-10 mb-2 text-neon-yellow"/>
                    <h2 className="text-3xl font-display font-bold">Portal Login</h2>
                    <p className="text-gray-400 text-sm mt-2">Access your Power Pulse profile</p>
                </div>
                
                {error && <div className="bg-red-500/10 border border-red-500/50 text-red-500 px-4 py-3 rounded mb-6 text-center text-sm">{error}</div>}
                
                <button onClick={handleGoogle} type="button" className="w-full bg-white text-gray-800 font-medium rounded py-3 mb-6 flex items-center justify-center hover:bg-gray-100 transition shadow-lg cursor-pointer">
                    <GoogleIcon /> Sign In With Google
                </button>
                
                <div className="flex items-center my-6">
                    <div className="flex-grow border-t border-white/10"></div>
                    <span className="px-4 text-gray-500 text-sm">OR USE CREDENTIALS</span>
                    <div className="flex-grow border-t border-white/10"></div>
                </div>

                <form onSubmit={handleSubmit} className="space-y-5">
                    <div>
                        <label className="block text-sm text-gray-400 mb-1">Membership ID or Phone Number</label>
                        <input required type="text" placeholder="e.g. PPG-1024 or 555-0101" className="w-full bg-dark-800 border border-white/10 rounded px-4 py-3 outline-none focus:border-neon-yellow transition"
                            value={identifier} onChange={e => setIdentifier(e.target.value)} />
                    </div>
                    <div>
                        <label className="block text-sm text-gray-400 mb-1">Password</label>
                        <input required type="password" placeholder="••••••••" className="w-full bg-dark-800 border border-white/10 rounded px-4 py-3 outline-none focus:border-neon-yellow transition"
                            value={password} onChange={e => setPassword(e.target.value)} />
                    </div>
                    <button type="submit" className="w-full py-3 mt-4 bg-neon-yellow text-black font-bold uppercase tracking-wider rounded hover:shadow-[0_0_15px_#fadb05] transition-all">
                        Login
                    </button>
                    <p className="text-center text-sm text-gray-400 mt-6 pt-4 border-t border-white/5">
                        Don't have an account? <a href="#pricing" className="text-neon-yellow hover:underline pb-1 border-b border-transparent hover:border-neon-yellow">Sign Up Here</a>
                    </p>
                </form>
             </div>
        </div>
    );
};

// --- Dashboards remain exactly same mechanics underneath ---
const PortalNav = ({ title }) => {
    const { logout } = useAppContext();
    return (
        <nav className="glass border-b border-white/10 sticky top-0 z-40">
            <div className="max-w-7xl mx-auto px-6 py-4 flex justify-between items-center">
                <div className="flex items-center space-x-2">
                    <span className="text-xl font-display font-bold text-white"><span className="text-neon-yellow">{title}</span> Portal</span>
                </div>
                <button onClick={logout} className="text-sm border border-white/20 px-4 py-2 rounded hover:bg-red-500/20 hover:text-red-400 hover:border-red-500/50 transition">
                    Logout
                </button>
            </div>
        </nav>
    );
};

const MemberDashboard = () => {
    const { currentUser, requestSlotChange } = useAppContext();
    const data = currentUser?.data;
    const [newSlot, setNewSlot] = useState('');
    const [successMsg, setSuccessMsg] = useState('');
    const [weight, setWeight] = useState(data?.weight || '');
    const [target, setTarget] = useState(data?.targetWeight || '');
    
    if (!data) return <div className="text-center p-10">Unauthorized</div>;

    const handleReq = () => {
        if (!newSlot) return;
        requestSlotChange(data.id, newSlot);
        setSuccessMsg("Request sent to Admin!");
        setNewSlot('');
        setTimeout(() => setSuccessMsg(''), 3000);
    };

    // Calculate Expiry Logic
    let expiryInfo = null;
    if (data.joinDate && data.plan) {
        let months = 1;
        if (data.plan.includes("3 Month")) months = 3;
        else if (data.plan.includes("6 Month")) months = 6;
        
        const join = new Date(data.joinDate);
        const expiry = new Date(join);
        expiry.setMonth(expiry.getMonth() + months);
        
        const today = new Date();
        const diffTime = expiry - today;
        const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
        
        expiryInfo = {
            dateStr: expiry.toISOString().split('T')[0],
            daysLeft: diffDays
        };
    }

    const transactions = data.transactions || [
        { id: 1, date: data.joinDate, amount: data.plan.match(/\d+/) ? data.plan.match(/\d+/)[0] + ' Rs' : '1200 Rs', plan: data.plan }
    ];

    return (
        <div className="min-h-screen bg-dark-900 text-white pb-20">
            <PortalNav title="Member" />
            <div className="max-w-7xl mx-auto px-6 py-12">
                <h1 className="text-3xl font-display font-bold animate-fade-in mb-6 drop-shadow-md">Welcome back, {data.name}!</h1>
                
                {/* Global Notice Board */}
                <div className="glass p-5 rounded-xl border border-neon-yellow/30 border-l-4 border-l-neon-yellow shadow-xl mb-8 animate-slide-up">
                     <h2 className="text-lg font-bold text-neon-yellow flex items-center gap-2 mb-2"><ZapIcon className="w-5 h-5"/> Gym Announcements</h2>
                     <p className="text-gray-300">🔥 <strong>Updates:</strong> New Bench Press machine arriving this Sunday! Gym closed tomorrow morning for maintenance, reopens at 5 PM.</p>
                </div>

                <div className="grid lg:grid-cols-3 gap-8">
                    
                    {/* COLUMN 1: Profile & Quick Actions */}
                    <div className="space-y-8">
                        {/* Status Card */}
                        <div className="glass p-8 rounded-xl border border-white/5 relative overflow-hidden shadow-xl">
                            <div className="absolute top-0 right-0 w-32 h-32 bg-neon-green/5 rounded-full blur-2xl"></div>
                            <h2 className="text-xl font-bold mb-4 flex items-center gap-2"><UserIcon/> Profile Details</h2>
                            <div className="mb-4">
                                <span className="text-sm text-gray-400">Membership ID: </span>
                                <span className="text-xl font-mono text-neon-yellow font-bold tracking-widest">{data.memberId}</span>
                            </div>
                            <div className="mb-4">
                                <span className="text-3xl font-bold text-white">{data.plan}</span>
                            </div>
                            <div className="space-y-2 text-gray-400 text-sm mb-6">
                                <p>Status: <span className={`font-bold text-base ${data.status === 'Paid' ? 'text-neon-green/90' : 'text-red-500/90'}`}>{data.status}</span></p>
                                <p>Joined: {data.joinDate}</p>
                                {expiryInfo && (
                                    <p className={expiryInfo.daysLeft <= 5 ? "text-red-500 font-bold" : "text-gray-300"}>
                                        Expires on: {expiryInfo.dateStr} ({expiryInfo.daysLeft} days remaining)
                                    </p>
                                )}
                                <p>Trainer: <span className="text-white font-medium">{data.trainer || 'None / General'}</span></p>
                                <p>Gym Slot: <span className="text-white font-medium">{data.slot}</span></p>
                                {data.email && <p>Email: {data.email}</p>}
                            </div>
                            
                            {data.status !== 'Paid' && (
                                <button className="w-full py-3 bg-neon-yellow text-black font-bold uppercase rounded shadow-lg mb-4 hover:shadow-[0_0_15px_#fadb05] transition-all">
                                    Pay Outstanding Fee
                                </button>
                            )}
                            <a href={`https://wa.me/919999999999?text=Hi%20Admin,%20I%20am%20${data.name}%20(${data.memberId}),%20I%20need%20help.`} target="_blank" 
                               className="w-full py-3 bg-[#25D366]/10 text-[#25D366] border border-[#25D366]/30 font-bold uppercase text-sm rounded flex items-center justify-center gap-2 hover:bg-[#25D366] hover:text-black transition-colors">
                                <ChatIcon /> Need help? Chat with Admin
                            </a>
                        </div>
                        
                        {/* Slot Request Card */}
                        <div className="glass p-6 rounded-xl border border-white/5 shadow-xl">
                            <h2 className="text-lg font-bold mb-3 flex items-center gap-2"><ClockIcon/> Change Workout Slot</h2>
                            <p className="text-gray-400 mb-4 text-xs">Admin approval is required.</p>
                            {successMsg && <div className="bg-neon-green/10 text-neon-green p-2 rounded mb-3 text-xs border border-neon-green/30">{successMsg}</div>}
                            <div className="flex gap-2">
                                <select className="flex-grow bg-dark-800 border border-white/10 rounded px-3 py-2 text-sm outline-none focus:border-neon-yellow/50"
                                    value={newSlot} onChange={e => setNewSlot(e.target.value)}>
                                    <option value="">Select Slot</option>
                                    <option value="Morning 6AM">Morning 6AM</option>
                                    <option value="Morning 8AM">Morning 8AM</option>
                                    <option value="Evening 5PM">Evening 5PM</option>
                                    <option value="Evening 7PM">Evening 7PM</option>
                                </select>
                                <button onClick={handleReq} className="px-4 py-2 bg-white/10 border border-white/20 rounded text-sm hover:bg-white/20 transition">
                                    Submit
                                </button>
                            </div>
                        </div>
                    </div>

                    {/* COLUMN 2 & 3: Wide Data Panels */}
                    <div className="lg:col-span-2 space-y-8">
                        
                        <div className="grid md:grid-cols-2 gap-8">
                            {/* Body Stats Tracker */}
                            <div className="glass p-6 rounded-xl border border-white/5 shadow-xl relative overflow-hidden">
                                <h2 className="text-xl font-bold mb-4">🏋️ Body Stats Tracker</h2>
                                <div className="flex gap-4 mb-6">
                                    <div className="flex-1">
                                        <label className="block text-xs text-gray-400 mb-1">Current Weight (kg)</label>
                                        <input type="number" placeholder="e.g. 75" value={weight} onChange={e=>setWeight(e.target.value)} 
                                               className="w-full bg-dark-800 border border-white/10 rounded px-3 py-2 text-white outline-none focus:border-neon-yellow" />
                                    </div>
                                    <div className="flex-1">
                                        <label className="block text-xs text-gray-400 mb-1">Target Weight (kg)</label>
                                        <input type="number" placeholder="e.g. 70" value={target} onChange={e=>setTarget(e.target.value)} 
                                               className="w-full bg-dark-800 border border-white/10 rounded px-3 py-2 text-white outline-none focus:border-neon-green" />
                                    </div>
                                </div>
                                {weight && target && (
                                    <div className="bg-dark-800/50 p-4 rounded-lg border border-white/5">
                                        <div className="flex justify-between text-xs text-gray-400 mb-2">
                                            <span>Progress to Goal</span>
                                            <span className="text-white font-bold">{Math.abs(weight-target)} kg to go</span>
                                        </div>
                                        <div className="w-full h-2 bg-dark-900 rounded-full overflow-hidden">
                                            <div className="h-full bg-gradient-to-r from-neon-yellow to-neon-green" style={{width: '65%'}}></div>
                                        </div>
                                        <p className="text-xs text-gray-500 mt-2 text-right">Bar visualization is simulated</p>
                                    </div>
                                )}
                            </div>

                            {/* Diet Plan / Workout Routine */}
                            <div className="glass p-6 rounded-xl border border-white/5 shadow-xl">
                                <h2 className="text-xl font-bold mb-4">📋 Standard Routine</h2>
                                <div className="space-y-3">
                                    <div className="p-3 border border-indigo-500/30 rounded bg-indigo-500/5">
                                        <h3 className="font-bold text-indigo-400 text-sm mb-1">Push/Pull/Legs Split</h3>
                                        <ul className="text-xs text-gray-300 space-y-1 list-disc pl-4">
                                            <li><span className="text-gray-400">Push:</span> Chest, Shoulders, Triceps</li>
                                            <li><span className="text-gray-400">Pull:</span> Back, Biceps, Rear Delts</li>
                                            <li><span className="text-gray-400">Legs:</span> Quads, Hamstrings, Calves</li>
                                        </ul>
                                    </div>
                                    <div className="p-3 border border-green-500/30 rounded bg-green-500/5">
                                        <h3 className="font-bold text-green-400 text-sm mb-1">Diet Guidelines</h3>
                                        <ul className="text-xs text-gray-300 space-y-1 list-disc pl-4">
                                            <li>1.8g - 2.2g Protein per kg bodyweight.</li>
                                            <li>Min 3 Liters water daily.</li>
                                        </ul>
                                    </div>
                                </div>
                            </div>
                        </div>

                        {/* Payment History Table */}
                        <div className="glass rounded-xl border border-white/5 shadow-xl overflow-hidden">
                            <div className="p-5 border-b border-white/5 flex justify-between items-center bg-white/5">
                                <h2 className="text-xl font-bold">💳 Payment History & Invoices</h2>
                                <span className="text-xs text-gray-400">Auto-generated</span>
                            </div>
                            <div className="overflow-x-auto">
                                <table className="w-full text-left">
                                    <thead className="bg-dark-800/80 text-gray-400 text-xs uppercase tracking-wider">
                                        <tr>
                                            <th className="px-5 py-3 font-medium">Transaction Date</th>
                                            <th className="px-5 py-3 font-medium">Plan Description</th>
                                            <th className="px-5 py-3 font-medium">Amount</th>
                                            <th className="px-5 py-3 font-medium">Status</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-white/5">
                                        {transactions.map(t => (
                                            <tr key={t.id} className="hover:bg-white/5 transition-colors">
                                                <td className="px-5 py-4 text-sm font-medium">{t.date}</td>
                                                <td className="px-5 py-4 text-sm text-gray-300">{t.plan}</td>
                                                <td className="px-5 py-4 text-sm text-neon-yellow">{t.amount}</td>
                                                <td className="px-5 py-4">
                                                    <span className="px-2 py-1 rounded bg-neon-green/10 text-neon-green border border-neon-green/20 text-xs font-bold uppercase">
                                                        Success
                                                    </span>
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        </div>

                    </div>
                </div>
            </div>
        </div>
    );
}

const AdminDashboard = () => {
    const { members, metrics, currentUser, slotRequests, resolveSlotRequest } = useAppContext();
    
    if (currentUser?.role !== 'ADMIN') return <div className="text-center p-10">Unauthorized</div>;

    return (
        <div className="min-h-screen bg-dark-900 text-white">
            <PortalNav title="Admin" />
            <div className="max-w-7xl mx-auto px-6 py-12">
                <div className="grid md:grid-cols-3 gap-6 mb-12">
                    <div className="glass p-6 rounded-xl border-l-4 border-neon-yellow shadow-lg">
                        <p className="text-gray-400 font-medium mb-1">Active Members</p>
                        <h2 className="text-4xl font-bold">{metrics.totalActive}</h2>
                    </div>
                    <div className="glass p-6 rounded-xl border-l-4 border-neon-green shadow-lg">
                        <p className="text-gray-400 font-medium mb-1">Revenue This Month</p>
                        <h2 className="text-4xl font-bold">{metrics.revenueThisMonth} Rs</h2>
                    </div>
                    <div className="glass p-6 rounded-xl border-l-4 border-red-500 shadow-lg">
                        <p className="text-gray-400 font-medium mb-1">Pending Fees</p>
                        <h2 className="text-4xl font-bold">{metrics.pendingPayments}</h2>
                    </div>
                </div>

                {slotRequests.length > 0 && (
                    <div className="glass rounded-xl overflow-hidden border border-neon-yellow/30 mb-8 border-l-4 border-l-neon-yellow shadow-2xl">
                        <div className="p-4 border-b border-white/5 bg-neon-yellow/5">
                            <h2 className="text-lg font-bold text-neon-yellow">Slot Replacement Inbox</h2>
                        </div>
                        <ul className="divide-y divide-white/5">
                            {slotRequests.map(req => (
                                <li key={req.id} className="p-4 flex items-center justify-between">
                                    <div>
                                        <p className="font-medium text-white">{req.memberName}</p>
                                        <p className="text-sm text-gray-400">Requested: {req.requestedSlot}</p>
                                    </div>
                                    <div className="flex gap-2">
                                        <button onClick={() => resolveSlotRequest(req.id, true)} className="px-3 py-1 bg-neon-green/20 text-neon-green border border-neon-green/30 rounded text-sm hover:bg-neon-green hover:text-black transition">Approve</button>
                                        <button onClick={() => resolveSlotRequest(req.id, false)} className="px-3 py-1 bg-red-500/20 text-red-500 border border-red-500/30 rounded text-sm hover:bg-red-500 hover:text-black transition">Deny</button>
                                    </div>
                                </li>
                            ))}
                        </ul>
                    </div>
                )}
                
                <div className="glass rounded-xl overflow-hidden border border-white/5 shadow-xl">
                    <div className="p-6 border-b border-white/5">
                        <div className="flex justify-between items-center">
                            <h2 className="text-xl font-display font-bold">Member Database</h2>
                            <span className="text-xs text-gray-500 border border-white/20 rounded px-2 py-1">Firebase Ready</span>
                        </div>
                    </div>
                    <div className="overflow-x-auto">
                        <table className="w-full text-left">
                            <thead className="bg-dark-800 text-gray-400 text-sm uppercase tracking-wider">
                                <tr>
                                    <th className="px-6 py-4 font-medium">ID & Name</th>
                                    <th className="px-6 py-4 font-medium">Contact</th>
                                    <th className="px-6 py-4 font-medium">Slot</th>
                                    <th className="px-6 py-4 font-medium">Status</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-white/5">
                                {members.map((member) => (
                                    <tr key={member.id} className="hover:bg-white/5 transition-colors">
                                        <td className="px-6 py-4">
                                            <div className="font-mono text-neon-yellow text-xs">{member.memberId}</div>
                                            <div className="font-medium">{member.name}</div>
                                        </td>
                                        <td className="px-6 py-4 text-sm text-gray-400">
                                            <div>{member.phone}</div>
                                            <div className="text-xs">{member.email}</div>
                                        </td>
                                        <td className="px-6 py-4 text-white font-medium">{member.slot}</td>
                                        <td className="px-6 py-4">
                                            <span className={`px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wide
                                                ${member.status === 'Paid' ? 'bg-neon-green/10 text-neon-green border border-neon-green/20' : 
                                                  member.status === 'Pending' ? 'bg-yellow-400/10 text-yellow-400 border border-yellow-400/20' : 
                                                  'bg-red-500/10 text-red-500 border border-red-500/20'}`}>
                                                {member.status}
                                            </span>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                </div>
            </div>
        </div>
    );
};

// --- App Component & Routing ---

const App = () => {
    const [currentRoute, setCurrentRoute] = useState(window.location.hash || '#/');

    useEffect(() => {
        const handleHashChange = () => setCurrentRoute(window.location.hash);
        window.addEventListener('hashchange', handleHashChange);
        return () => window.removeEventListener('hashchange', handleHashChange);
    }, []);

    const renderRoute = () => {
        if (currentRoute === '#/login') return <LoginPage />;
        if (currentRoute === '#/dashboard') return <MemberDashboard />;
        if (currentRoute === '#/admin') return <AdminDashboard />;
        return <LandingPage />;
    };

    return (
        <AppProvider>
            {renderRoute()}
        </AppProvider>
    );
};

// --- Render Setup ---
const rootNode = document.getElementById('root');
const root = ReactDOM.createRoot(rootNode);
root.render(<App />);
