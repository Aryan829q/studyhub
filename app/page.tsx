'use client';

import { useEffect, useState } from 'react';
import { supabase } from '../lib/supabaseClient';
import Auth from '../components/Auth';
import { 
  BookOpen, FileText, AlertCircle, CheckCircle2, 
  Bell, Upload, Plus, Edit3, Search, X, Trash2, ArrowLeft, Download, Folder, Settings, Check
} from 'lucide-react';

interface Subject {
  id: string;
  title: string;
  code: string;
  semester: number;
}

interface Material {
  id: string;
  title: string;
  file_size: string;
  file_url?: string;
  subject_id?: string | null;
  created_at: string;
}

interface Task {
  id: string;
  title: string;
  status: string;
}

export default function Home() {
  const [session, setSession] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  // Database States
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [materials, setMaterials] = useState<Material[]>([]);
  const [tasks, setTasks] = useState<Task[]>([]);

  // UI Dropdown State
  const [showNotifications, setShowNotifications] = useState(false);

  // Semester Progress State
  const [currentWeek, setCurrentWeek] = useState(8);
  const [totalWeeks, setTotalWeeks] = useState(16);
  const [isEditingWeeks, setIsEditingWeeks] = useState(false);

  // Navigation State
  const [selectedSubject, setSelectedSubject] = useState<Subject | null>(null);

  // Active Modal Control
  const [activeModal, setActiveModal] = useState<'subject' | 'pdf' | 'reminder' | null>(null);

  // Form Inputs
  const [newSubTitle, setNewSubTitle] = useState('');
  const [newSubCode, setNewSubCode] = useState('');
  const [newSubSem, setNewSubSem] = useState(1);
  
  // Real File Upload State
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [uploadSubjectId, setUploadSubjectId] = useState<string>('');
  const [uploading, setUploading] = useState(false);

  const [newTaskTitle, setNewTaskTitle] = useState('');

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      setSession(session);
      setLoading(false);
      if (session) fetchAllData(session.user.id);
    });

    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      setSession(session);
      if (session) fetchAllData(session.user.id);
    });

    return () => subscription.unsubscribe();
  }, []);

  const fetchAllData = async (userId: string) => {
    const { data: subData } = await supabase
      .from('subjects')
      .select('*')
      .eq('user_id', userId)
      .order('created_at', { ascending: false });
    if (subData) setSubjects(subData);

    const { data: matData } = await supabase
      .from('study_materials')
      .select('*')
      .eq('user_id', userId)
      .order('created_at', { ascending: false });
    if (matData) setMaterials(matData);

    const { data: taskData } = await supabase
      .from('tasks')
      .select('*')
      .eq('user_id', userId)
      .order('created_at', { ascending: false });
    if (taskData) setTasks(taskData);
  };

  const openPdfModal = () => {
    if (selectedSubject) {
      setUploadSubjectId(selectedSubject.id);
    } else {
      setUploadSubjectId('');
    }
    setActiveModal('pdf');
  };

  // --- Handlers ---

  const handleAddSubject = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!session || !newSubTitle) return;
    const { error } = await supabase.from('subjects').insert([
      { user_id: session.user.id, title: newSubTitle, code: newSubCode, semester: Number(newSubSem) }
    ]);
    if (!error) {
      setNewSubTitle(''); setNewSubCode(''); setActiveModal(null);
      fetchAllData(session.user.id);
    }
  };

  const handleUploadDeviceFile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!session || !selectedFile) return;

    try {
      setUploading(true);
      const fileExt = selectedFile.name.split('.').pop();
      const fileName = `${Math.random()}-${Date.now()}.${fileExt}`;
      const filePath = `${session.user.id}/${fileName}`;

      const { error: uploadError } = await supabase.storage
        .from('materials')
        .upload(filePath, selectedFile);

      if (uploadError) {
        console.warn('Storage error, saving record directly:', uploadError.message);
      }

      const { data: publicUrlData } = supabase.storage
        .from('materials')
        .getPublicUrl(filePath);

      const fileSizeFormatted = `${(selectedFile.size / (1024 * 1024)).toFixed(1)} MB`;

      const { error: dbError } = await supabase.from('study_materials').insert([
        { 
          user_id: session.user.id, 
          title: selectedFile.name, 
          file_size: fileSizeFormatted,
          file_url: publicUrlData?.publicUrl || '',
          subject_id: uploadSubjectId || null
        }
      ]);

      if (!dbError) {
        setSelectedFile(null);
        setUploadSubjectId('');
        setActiveModal(null);
        fetchAllData(session.user.id);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setUploading(false);
    }
  };

  const handleAddTask = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!session || !newTaskTitle) return;
    const { error } = await supabase.from('tasks').insert([
      { user_id: session.user.id, title: newTaskTitle, status: 'pending' }
    ]);
    if (!error) {
      setNewTaskTitle(''); setActiveModal(null);
      fetchAllData(session.user.id);
    }
  };

  const handleToggleTaskStatus = async (taskId: string, currentStatus: string) => {
    const newStatus = currentStatus === 'completed' ? 'pending' : 'completed';
    await supabase.from('tasks').update({ status: newStatus }).eq('id', taskId);
    if (session) fetchAllData(session.user.id);
  };

  const handleDeleteSubject = async (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    await supabase.from('subjects').delete().eq('id', id);
    if (session) fetchAllData(session.user.id);
    if (selectedSubject?.id === id) setSelectedSubject(null);
  };

  const handleDeleteMaterial = async (id: string) => {
    await supabase.from('study_materials').delete().eq('id', id);
    if (session) fetchAllData(session.user.id);
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-[#0a0a12] text-white flex items-center justify-center">
        <p className="animate-pulse text-indigo-400 font-medium">Loading StudyHub...</p>
      </div>
    );
  }

  if (!session) {
    return (
      <main className="min-h-screen bg-[#0a0a12] p-4 flex items-center justify-center">
        <Auth onLoginSuccess={() => {}} />
      </main>
    );
  }

  const pendingTasks = tasks.filter(t => t.status === 'pending');
  const completedTasks = tasks.filter(t => t.status === 'completed').length;

  const currentSubjectMaterials = selectedSubject 
    ? materials.filter(m => m.subject_id === selectedSubject.id)
    : [];

  const progressPercentage = Math.min(Math.round((currentWeek / (totalWeeks || 1)) * 100), 100);

  return (
    <main className="min-h-screen bg-[#07070e] text-slate-100 p-6 md:p-10 font-sans">
      <div className="max-w-7xl mx-auto space-y-6">

        {/* Top Navbar */}
        <header className="flex justify-between items-center border-b border-slate-800/60 pb-5">
          <div className="relative w-80">
            <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-500" />
            <input 
              type="text" 
              placeholder="Search subjects, PDFs, reminders..." 
              className="w-full bg-[#10101c] border border-slate-800 rounded-xl pl-9 pr-4 py-2 text-xs text-slate-300 focus:outline-none focus:border-indigo-500"
            />
          </div>

          <div className="flex items-center space-x-4 text-xs relative">
            <span className="text-slate-400 font-mono">Mon, 3 Aug 2026</span>
            
            {/* Notification Bell Button */}
            <div className="relative">
              <button 
                onClick={() => setShowNotifications(!showNotifications)}
                className="p-2 bg-[#10101c] border border-slate-800 rounded-lg hover:border-slate-700 text-slate-300 relative transition"
              >
                <Bell className="w-4 h-4" />
                {pendingTasks.length > 0 && (
                  <span className="absolute -top-1 -right-1 w-4 h-4 bg-red-500 text-white rounded-full text-[9px] font-bold flex items-center justify-center animate-pulse">
                    {pendingTasks.length}
                  </span>
                )}
              </button>

              {/* Notification Dropdown Panel */}
              {showNotifications && (
                <div className="absolute right-0 mt-2 w-80 bg-[#10101e] border border-slate-800 rounded-2xl shadow-2xl p-4 z-50 space-y-3">
                  <div className="flex justify-between items-center border-b border-slate-800 pb-2">
                    <h3 className="font-semibold text-xs text-white">Notifications & Reminders</h3>
                    <span className="text-[10px] text-indigo-400 bg-indigo-950 px-2 py-0.5 rounded border border-indigo-800">
                      {pendingTasks.length} Pending
                    </span>
                  </div>

                  {pendingTasks.length === 0 ? (
                    <p className="text-[11px] text-slate-500 text-center py-4">All caught up! No active reminders.</p>
                  ) : (
                    <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
                      {pendingTasks.map((task) => (
                        <div key={task.id} className="p-2 bg-[#141424] border border-slate-800 rounded-lg flex items-center justify-between text-xs">
                          <span className="text-slate-300 truncate pr-2">{task.title}</span>
                          <button 
                            onClick={() => handleToggleTaskStatus(task.id, task.status)}
                            className="p-1 text-slate-500 hover:text-emerald-400 transition"
                            title="Mark as completed"
                          >
                            <Check className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}

                  <button 
                    onClick={() => {
                      setShowNotifications(false);
                      setActiveModal('reminder');
                    }}
                    className="w-full text-center py-2 bg-indigo-600/20 text-indigo-400 border border-indigo-500/30 rounded-lg hover:bg-indigo-600/30 text-[11px] font-medium transition"
                  >
                    + Add New Reminder
                  </button>
                </div>
              )}
            </div>

            <button 
              onClick={() => supabase.auth.signOut()} 
              className="px-3 py-1.5 bg-indigo-600/20 text-indigo-400 border border-indigo-500/30 rounded-lg hover:bg-indigo-600/30 transition"
            >
              Log Out
            </button>
          </div>
        </header>

        {selectedSubject ? (
          /* DEDICATED SUBJECT VIEW */
          <div className="space-y-6 animate-fadeIn">
            <button 
              onClick={() => setSelectedSubject(null)}
              className="flex items-center gap-2 text-xs text-indigo-400 hover:text-indigo-300 transition bg-[#10101c] px-3 py-2 rounded-lg border border-slate-800"
            >
              <ArrowLeft className="w-4 h-4" /> Back to Dashboard
            </button>

            <div className="bg-[#10101e] border border-slate-800/80 rounded-2xl p-6">
              <div className="flex justify-between items-start">
                <div>
                  <span className="text-xs font-mono bg-indigo-950 text-indigo-400 px-2.5 py-1 rounded border border-indigo-800">
                    {selectedSubject.code || 'CS-COURSE'}
                  </span>
                  <h1 className="text-3xl font-bold text-white mt-3">{selectedSubject.title}</h1>
                  <p className="text-xs text-slate-400 mt-1">Semester {selectedSubject.semester} · Active Course Module</p>
                </div>
                <div className="flex items-center gap-3">
                  <button 
                    onClick={openPdfModal}
                    className="p-2 bg-teal-500/10 hover:bg-teal-500/20 text-teal-400 rounded-lg text-xs transition flex items-center gap-1.5 border border-teal-500/30 font-medium"
                  >
                    <Upload className="w-4 h-4" /> Add Attachment
                  </button>
                  <button 
                    onClick={(e) => handleDeleteSubject(selectedSubject.id, e)}
                    className="p-2 bg-red-500/10 hover:bg-red-500/20 text-red-400 rounded-lg text-xs transition flex items-center gap-1 border border-red-500/30"
                  >
                    <Trash2 className="w-4 h-4" /> Delete Course
                  </button>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <div className="bg-[#10101e] border border-slate-800/80 p-6 rounded-2xl">
                <h3 className="text-sm font-semibold text-white mb-4">Syllabus & Modules</h3>
                <div className="space-y-2 text-xs text-slate-400">
                  <div className="p-3 bg-[#141424] border border-slate-800 rounded-xl flex justify-between items-center">
                    <span>Module 1: Architecture Overview & Fundamentals</span>
                    <span className="text-indigo-400 font-medium">Completed</span>
                  </div>
                  <div className="p-3 bg-[#141424] border border-slate-800 rounded-xl flex justify-between items-center">
                    <span>Module 2: Advanced Data Flow & Structures</span>
                    <span className="text-amber-400 font-medium">In Progress</span>
                  </div>
                </div>
              </div>

              <div className="bg-[#10101e] border border-slate-800/80 p-6 rounded-2xl">
                <div className="flex justify-between items-center mb-4">
                  <h3 className="text-sm font-semibold text-white flex items-center gap-2">
                    <Folder className="w-4 h-4 text-amber-400" /> Subject Attachments
                  </h3>
                  <span className="text-[10px] text-slate-400 bg-slate-900 px-2 py-0.5 rounded border border-slate-800">
                    {currentSubjectMaterials.length} file(s)
                  </span>
                </div>

                {currentSubjectMaterials.length === 0 ? (
                  <p className="text-xs text-slate-500 text-center py-8 border border-dashed border-slate-800 rounded-xl">
                    No attachments uploaded for <strong className="text-slate-400">{selectedSubject.title}</strong> yet.
                  </p>
                ) : (
                  <div className="space-y-3">
                    {currentSubjectMaterials.map((mat) => (
                      <div key={mat.id} className="flex items-center justify-between p-3 bg-[#141424] border border-slate-800 rounded-xl">
                        <div className="flex items-center space-x-3 overflow-hidden">
                          <div className="p-2 bg-teal-500/10 text-teal-400 rounded-lg flex-shrink-0">
                            <FileText className="w-4 h-4" />
                          </div>
                          <div className="truncate">
                            <h4 className="text-xs font-medium text-white truncate">{mat.title}</h4>
                            <p className="text-[10px] text-slate-500">{mat.file_size}</p>
                          </div>
                        </div>
                        <div className="flex items-center gap-2 flex-shrink-0">
                          {mat.file_url && (
                            <a 
                              href={mat.file_url} target="_blank" rel="noreferrer" 
                              className="p-1.5 text-slate-400 hover:text-teal-400 transition"
                              title="Download File"
                            >
                              <Download className="w-4 h-4" />
                            </a>
                          )}
                          <button 
                            onClick={() => handleDeleteMaterial(mat.id)}
                            className="p-1.5 text-slate-600 hover:text-red-400 transition"
                            title="Delete Material"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        ) : (
          /* MAIN DASHBOARD VIEW */
          <>
            {/* Welcome Banner */}
            <div className="bg-[#10101e] border border-slate-800/80 rounded-2xl p-6 flex justify-between items-center">
              <div className="flex items-center space-x-4">
                <div className="w-12 h-12 bg-indigo-500/20 border border-indigo-500/40 rounded-full flex items-center justify-center text-indigo-400 font-bold text-lg">
                  AR
                </div>
                <div>
                  <p className="text-xs text-amber-400 flex items-center gap-1 font-medium">☀️ Good Morning</p>
                  <h1 className="text-2xl font-bold text-white">Good Morning, Aryan 👋</h1>
                  <p className="text-xs text-slate-400">Ready to conquer today&apos;s study goals?</p>
                </div>
              </div>

              {/* Editable Semester Progress Widget */}
              <div className="text-right">
                <div className="flex items-center justify-end gap-1.5 mb-1">
                  <p className="text-xs text-slate-400">Semester Progress</p>
                  <button 
                    onClick={() => setIsEditingWeeks(!isEditingWeeks)}
                    className="text-slate-500 hover:text-indigo-400 p-0.5 transition"
                    title="Edit Semester Weeks"
                  >
                    <Settings className="w-3 h-3" />
                  </button>
                </div>

                {isEditingWeeks ? (
                  <div className="flex items-center gap-1.5 justify-end">
                    <span className="text-xs text-slate-400">Wk</span>
                    <input 
                      type="number" 
                      min="1" 
                      max={totalWeeks}
                      value={currentWeek} 
                      onChange={(e) => setCurrentWeek(Number(e.target.value))}
                      className="w-12 bg-slate-900 border border-indigo-500/50 rounded text-center text-xs text-white py-0.5"
                    />
                    <span className="text-xs text-slate-400">/</span>
                    <input 
                      type="number" 
                      min="1" 
                      value={totalWeeks} 
                      onChange={(e) => setTotalWeeks(Number(e.target.value))}
                      className="w-12 bg-slate-900 border border-indigo-500/50 rounded text-center text-xs text-white py-0.5"
                    />
                    <button 
                      onClick={() => setIsEditingWeeks(false)}
                      className="text-[10px] bg-indigo-600 text-white px-2 py-1 rounded font-medium ml-1"
                    >
                      Done
                    </button>
                  </div>
                ) : (
                  <p 
                    onClick={() => setIsEditingWeeks(true)}
                    className="text-sm font-bold text-white cursor-pointer hover:text-indigo-300 transition" 
                    title="Click to edit weeks"
                  >
                    Week {currentWeek} of {totalWeeks}
                  </p>
                )}

                <div className="w-32 bg-slate-800 h-1.5 rounded-full mt-2 overflow-hidden ml-auto">
                  <div 
                    className="bg-indigo-500 h-full transition-all duration-300"
                    style={{ width: `${progressPercentage}%` }}
                  ></div>
                </div>
              </div>
            </div>

            {/* Metric Cards */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="bg-[#10101e] border border-slate-800/80 p-5 rounded-2xl space-y-3">
                <BookOpen className="w-5 h-5 text-indigo-400" />
                <div>
                  <h3 className="text-3xl font-bold text-white">{subjects.length}</h3>
                  <p className="text-xs uppercase tracking-wider text-slate-500 font-semibold mt-1">Active Subjects</p>
                </div>
                <p className="text-xs text-emerald-400 font-medium">+1 this semester</p>
              </div>

              <div className="bg-[#10101e] border border-slate-800/80 p-5 rounded-2xl space-y-3">
                <FileText className="w-5 h-5 text-teal-400" />
                <div>
                  <h3 className="text-3xl font-bold text-white">{materials.length}</h3>
                  <p className="text-xs uppercase tracking-wider text-slate-500 font-semibold mt-1">Study Materials</p>
                </div>
                <p className="text-xs text-teal-400 font-medium">Synced from DB</p>
              </div>

              <div className="bg-[#10101e] border border-slate-800/80 p-5 rounded-2xl space-y-3">
                <AlertCircle className="w-5 h-5 text-red-400" />
                <div>
                  <h3 className="text-3xl font-bold text-white">{pendingTasks.length}</h3>
                  <p className="text-xs uppercase tracking-wider text-slate-500 font-semibold mt-1">Pending Tasks</p>
                </div>
                <p className="text-xs text-red-400 font-medium">Needs attention!</p>
              </div>

              <div className="bg-[#10101e] border border-slate-800/80 p-5 rounded-2xl space-y-3">
                <CheckCircle2 className="w-5 h-5 text-emerald-400" />
                <div>
                  <h3 className="text-3xl font-bold text-white">{completedTasks}</h3>
                  <p className="text-xs uppercase tracking-wider text-slate-500 font-semibold mt-1">Completed Tasks</p>
                </div>
                <p className="text-xs text-emerald-400 font-medium">
                  {tasks.length > 0 ? Math.round((completedTasks / tasks.length) * 100) : 0}% completion
                </p>
              </div>
            </div>

            {/* Enrolled Subjects */}
            <div className="bg-[#10101e] border border-slate-800/80 p-6 rounded-2xl">
              <div className="flex justify-between items-center mb-4">
                <h2 className="text-base font-semibold text-white">Your Enrolled Subjects</h2>
                <button 
                  onClick={() => setActiveModal('subject')}
                  className="text-xs text-indigo-400 hover:text-indigo-300 flex items-center gap-1 font-medium"
                >
                  <Plus className="w-3.5 h-3.5" /> Add New
                </button>
              </div>

              {subjects.length === 0 ? (
                <p className="text-xs text-slate-500 text-center py-6 border border-dashed border-slate-800 rounded-xl">
                  No subjects added yet. Click &quot;New Subject&quot; under Quick Actions!
                </p>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  {subjects.map((sub) => {
                    const subFiles = materials.filter(m => m.subject_id === sub.id).length;
                    return (
                      <div 
                        key={sub.id} 
                        onClick={() => setSelectedSubject(sub)}
                        className="p-4 bg-[#141424] border border-slate-800 hover:border-indigo-500/50 rounded-xl cursor-pointer transition flex justify-between items-start group"
                      >
                        <div>
                          <span className="text-[10px] font-mono bg-indigo-950 text-indigo-400 px-2 py-0.5 rounded border border-indigo-800">
                            {sub.code || 'CS'}
                          </span>
                          <h3 className="font-bold text-sm text-white mt-2 group-hover:text-indigo-300 transition">{sub.title}</h3>
                          <p className="text-[11px] text-slate-400 mt-0.5">Semester {sub.semester} · {subFiles} file(s)</p>
                        </div>
                        <button 
                          onClick={(e) => handleDeleteSubject(sub.id, e)}
                          className="text-slate-600 hover:text-red-400 p-1 transition"
                          title="Delete Subject"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Quick Actions & Recent Materials */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {/* Quick Actions */}
              <div className="bg-[#10101e] border border-slate-800/80 p-6 rounded-2xl">
                <h2 className="text-base font-semibold text-white mb-4">Quick Actions</h2>
                <div className="grid grid-cols-2 gap-4">
                  <button 
                    onClick={() => setActiveModal('reminder')}
                    className="p-4 bg-[#141424] border border-slate-800 hover:border-indigo-500/50 rounded-xl flex flex-col items-center justify-center space-y-2 text-indigo-400 transition"
                  >
                    <Bell className="w-5 h-5" />
                    <span className="text-xs font-semibold">Add Reminder</span>
                  </button>
                  <button 
                    onClick={openPdfModal}
                    className="p-4 bg-[#141424] border border-slate-800 hover:border-teal-500/50 rounded-xl flex flex-col items-center justify-center space-y-2 text-teal-400 transition"
                  >
                    <Upload className="w-5 h-5" />
                    <span className="text-xs font-semibold">Upload PDF</span>
                  </button>
                  <button 
                    onClick={() => setActiveModal('subject')}
                    className="p-4 bg-[#141424] border border-slate-800 hover:border-emerald-500/50 rounded-xl flex flex-col items-center justify-center space-y-2 text-emerald-400 transition"
                  >
                    <Plus className="w-5 h-5" />
                    <span className="text-xs font-semibold">New Subject</span>
                  </button>
                  <button 
                    onClick={() => setActiveModal('reminder')}
                    className="p-4 bg-[#141424] border border-slate-800 hover:border-amber-500/50 rounded-xl flex flex-col items-center justify-center space-y-2 text-amber-400 transition"
                  >
                    <Edit3 className="w-5 h-5" />
                    <span className="text-xs font-semibold">Quick Note</span>
                  </button>
                </div>
              </div>

              {/* Dynamic Materials */}
              <div className="bg-[#10101e] border border-slate-800/80 p-6 rounded-2xl">
                <h2 className="text-base font-semibold text-white mb-4">All Recent Materials</h2>
                {materials.length === 0 ? (
                  <p className="text-xs text-slate-500 text-center py-8 border border-dashed border-slate-800 rounded-xl">
                    No materials added yet. Click &quot;Upload PDF&quot; to pick a file!
                  </p>
                ) : (
                  <div className="space-y-3">
                    {materials.map((mat) => {
                      const linkedSub = subjects.find(s => s.id === mat.subject_id);
                      return (
                        <div key={mat.id} className="flex items-center justify-between p-3 bg-[#141424] border border-slate-800 rounded-xl">
                          <div className="flex items-center space-x-3 overflow-hidden">
                            <div className="p-2 bg-teal-500/10 text-teal-400 rounded-lg flex-shrink-0">
                              <FileText className="w-4 h-4" />
                            </div>
                            <div className="truncate">
                              <h4 className="text-xs font-medium text-white truncate">{mat.title}</h4>
                              <div className="flex items-center gap-2 mt-0.5">
                                <span className="text-[10px] text-slate-500">{mat.file_size}</span>
                                {linkedSub ? (
                                  <span className="text-[9px] bg-indigo-950 text-indigo-400 px-1.5 py-0.2 rounded border border-indigo-800">
                                    {linkedSub.title}
                                  </span>
                                ) : (
                                  <span className="text-[9px] bg-slate-800 text-slate-400 px-1.5 py-0.2 rounded">
                                    General
                                  </span>
                                )}
                              </div>
                            </div>
                          </div>
                          <div className="flex items-center gap-2 flex-shrink-0">
                            {mat.file_url && (
                              <a 
                                href={mat.file_url} target="_blank" rel="noreferrer" 
                                className="p-1.5 text-slate-400 hover:text-teal-400 transition"
                                title="Download File"
                              >
                                <Download className="w-4 h-4" />
                              </a>
                            )}
                            <button 
                              onClick={() => handleDeleteMaterial(mat.id)}
                              className="p-1.5 text-slate-600 hover:text-red-400 transition"
                              title="Delete Material"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          </>
        )}

        {/* MODAL DIALOGS */}
        {activeModal && (
          <div className="fixed inset-0 bg-black/80 backdrop-blur-md flex items-center justify-center p-4 z-[9999]">
            <div className="bg-[#10101e] border border-slate-800 p-6 rounded-2xl max-w-md w-full space-y-4 shadow-2xl relative z-[10000]">
              <button 
                onClick={() => setActiveModal(null)}
                className="absolute right-4 top-4 text-slate-400 hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>

              {activeModal === 'subject' && (
                <form onSubmit={handleAddSubject} className="space-y-4">
                  <h3 className="text-lg font-bold text-white">Add New Subject</h3>
                  <input 
                    type="text" required placeholder="Subject Title (e.g. DBMS)" 
                    className="w-full p-3 bg-slate-900 border border-slate-700 rounded-lg text-xs text-white"
                    value={newSubTitle} onChange={(e) => setNewSubTitle(e.target.value)}
                  />
                  <input 
                    type="text" placeholder="Code (e.g. CS301)" 
                    className="w-full p-3 bg-slate-900 border border-slate-700 rounded-lg text-xs text-white"
                    value={newSubCode} onChange={(e) => setNewSubCode(e.target.value)}
                  />
                  <input 
                    type="number" min="1" max="8" placeholder="Semester" 
                    className="w-full p-3 bg-slate-900 border border-slate-700 rounded-lg text-xs text-white"
                    value={newSubSem} onChange={(e) => setNewSubSem(Number(e.target.value))}
                  />
                  <button type="submit" className="w-full py-3 bg-indigo-600 hover:bg-indigo-500 rounded-lg font-semibold text-xs text-white transition">
                    Save Subject
                  </button>
                </form>
              )}

              {activeModal === 'pdf' && (
                <form onSubmit={handleUploadDeviceFile} className="space-y-4">
                  <h3 className="text-lg font-bold text-white">Upload File from Device</h3>
                  
                  <div>
                    <label className="block text-xs font-medium text-slate-400 mb-1">
                      Assign to Subject / Folder
                    </label>
                    <select
                      value={uploadSubjectId}
                      onChange={(e) => setUploadSubjectId(e.target.value)}
                      className="w-full p-3 bg-slate-900 border border-slate-700 rounded-lg text-xs text-white focus:outline-none focus:border-teal-500"
                    >
                      <option value="">-- General (No Specific Subject) --</option>
                      {subjects.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.title} ({s.code || 'CS'})
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="border-2 border-dashed border-slate-800 hover:border-teal-500/50 p-6 rounded-xl text-center space-y-2 cursor-pointer relative bg-slate-900/40">
                    <Upload className="w-8 h-8 text-teal-400 mx-auto" />
                    <p className="text-xs text-slate-300 font-medium">
                      {selectedFile ? selectedFile.name : 'Click or browse to choose a PDF / file'}
                    </p>
                    <p className="text-[10px] text-slate-500">Supports PDF, DOCX, PPTX up to 25MB</p>
                    <input 
                      type="file" 
                      accept=".pdf,.doc,.docx,.ppt,.pptx"
                      required
                      onChange={(e) => setSelectedFile(e.target.files?.[0] || null)}
                      className="absolute inset-0 opacity-0 cursor-pointer"
                    />
                  </div>
                  
                  <button 
                    type="submit" 
                    disabled={uploading}
                    className="w-full py-3 bg-teal-600 hover:bg-teal-500 rounded-lg font-semibold text-xs text-white transition disabled:opacity-50"
                  >
                    {uploading ? 'Uploading File...' : 'Upload Selected File'}
                  </button>
                </form>
              )}

              {activeModal === 'reminder' && (
                <form onSubmit={handleAddTask} className="space-y-4">
                  <h3 className="text-lg font-bold text-white">Create Task / Reminder</h3>
                  <input 
                    type="text" required placeholder="Task Description (e.g. Submit MES Assignment)" 
                    className="w-full p-3 bg-slate-900 border border-slate-700 rounded-lg text-xs text-white"
                    value={newTaskTitle} onChange={(e) => setNewTaskTitle(e.target.value)}
                  />
                  <button type="submit" className="w-full py-3 bg-amber-600 hover:bg-amber-500 rounded-lg font-semibold text-xs text-white transition">
                    Save Task
                  </button>
                </form>
              )}
            </div>
          </div>
        )}

      </div>
    </main>
  );
}