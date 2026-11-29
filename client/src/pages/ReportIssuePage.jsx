import React, { useState, useRef, useEffect } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { useLanguage } from '../context/LanguageContext';
import { classifyCivicImage } from '../services/aiService';
import { 
  supabase, 
  isSupabaseConfigured, 
  saveComplaintForCitizen,
  checkDuplicateComplaints,
  supportParentIssue,
  DEPARTMENTS
} from '../services/supabase';
import { identifyWardByGPS, getWardByNameOrNumber, SHIVAMOGGA_WARDS_DATA } from '../services/wardData';
import { generateComplaintPDF } from '../services/pdfGenerator';
import { dispatchCouncillorNotification } from '../services/notificationService';
import { dispatchCitizenToCouncillorPush } from '../services/fcmDispatchService';
import { 
  Camera, 
  Upload, 
  MapPin, 
  BrainCircuit, 
  Check, 
  AlertCircle, 
  CheckCircle2, 
  Clock, 
  RefreshCw, 
  ArrowRight,
  Sparkles,
  Info,
  ThumbsUp,
  AlertTriangle,
  Building2,
  ShieldCheck,
  ExternalLink,
  Download,
  Phone,
  UserCheck,
  FileText
} from 'lucide-react';

const CATEGORIES = [
  "Road Damage",
  "Garbage Overflow",
  "Drainage and Sewage",
  "Broken Streetlights",
  "Water Leakage",
  "Other / Uncertain"
];

const SHIVAMOGGA_WARDS = [
  "Ward 1 - Gandhi Park & Old Thirthahalli Road",
  "Ward 5 - Park Road & Durgigudi",
  "Ward 8 - Tilak Nagar & Basavanagudi",
  "Ward 10 - Gandhi Bazar & Nehru Road",
  "Ward 12 - Ashoka Circle & B.H. Road",
  "Ward 15 - Jayanagar & Kuvempu Road",
  "Ward 18 - Vinobha Nagar Main & 8th Cross",
  "Ward 21 - Sharavathi Nagar & Police Colony",
  "Ward 24 - Gopal Gowda Extension",
  "Ward 28 - Vidyanagar & Sahyadri College Area",
  "Ward 32 - Alkola Circle & Sagar Road",
  "Ward 35 - Shimoga Railway Station Road"
];

export const ReportIssuePage = () => {
  const { user } = useAuth();
  const { success, error, info } = useToast();
  const { language, t } = useLanguage();
  const navigate = useNavigate();

  // Form states
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState('');
  const [locationName, setLocationName] = useState('');
  const [selectedWard, setSelectedWard] = useState(SHIVAMOGGA_WARDS[4]);
  const [latitude, setLatitude] = useState(null);
  const [longitude, setLongitude] = useState(null);
  const [geoLocating, setGeoLocating] = useState(false);
  const [detectedWardInfo, setDetectedWardInfo] = useState(() => getWardByNameOrNumber(SHIVAMOGGA_WARDS[4]));
  
  // Citizen contact details
  const [citizenMobile, setCitizenMobile] = useState(user?.phone || '+91 98450 12345');
  const [citizenName, setCitizenName] = useState(user?.full_name || 'Ramesh Gowda');
  
  // Image and AI states
  const [imageFile, setImageFile] = useState(null);
  const [imagePreview, setImagePreview] = useState(null);
  const [aiAnalyzing, setAiAnalyzing] = useState(false);
  const [aiResult, setAiResult] = useState(null);
  const [aiAccepted, setAiAccepted] = useState(false);

  // Duplicate Detection & Parent Issue states (Phase 4 requirement)
  const [duplicateCheckResult, setDuplicateCheckResult] = useState(null);
  const [isCheckingDuplicates, setIsCheckingDuplicates] = useState(false);
  const [dismissDuplicateWarning, setDismissDuplicateWarning] = useState(false);
  const [supportingIssue, setSupportingIssue] = useState(false);

  // Submission state
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [createdComplaint, setCreatedComplaint] = useState(null);

  const fileInputRef = useRef(null);

  // Department mapping based on selected category
  const departmentInfo = category && DEPARTMENTS[category] ? DEPARTMENTS[category] : null;

  // Real-time pre-submission duplicate check triggered when title, category, or location changes
  useEffect(() => {
    if (!title.trim() && !category) {
      setDuplicateCheckResult(null);
      return;
    }

    const timer = setTimeout(() => {
      setIsCheckingDuplicates(true);
      try {
        const candidate = {
          title: title.trim(),
          description: description.trim(),
          category: category,
          latitude: latitude || 13.9299,
          longitude: longitude || 75.5681
        };

        const result = checkDuplicateComplaints(candidate);
        setDuplicateCheckResult(result);
        if (result.is_duplicate) {
          setDismissDuplicateWarning(false);
        }
      } catch (err) {
        console.error("Duplicate check error:", err);
      } finally {
        setIsCheckingDuplicates(false);
      }
    }, 600);

    return () => clearTimeout(timer);
  }, [title, description, category, latitude, longitude]);

  // Handle GPS location detection & automated ward mapping
  const handleDetectLocation = () => {
    if (!navigator.geolocation) {
      error("Geolocation is not supported by your browser.");
      return;
    }
    setGeoLocating(true);
    info(language === 'kn' ? "ನಿಮ್ಮ ಜಿಪಿಎಸ್ ಸ್ಥಳವನ್ನು ಪತ್ತೆ ಮಾಡಲಾಗುತ್ತಿದೆ..." : "Detecting GPS coordinates & identifying your municipal ward...");

    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const lat = Number(pos.coords.latitude.toFixed(6));
        const lng = Number(pos.coords.longitude.toFixed(6));
        setLatitude(lat);
        setLongitude(lng);
        setGeoLocating(false);

        // Map to exact Shivamogga Municipal Ward
        const mappedWard = identifyWardByGPS(lat, lng);
        if (mappedWard) {
          setDetectedWardInfo(mappedWard);
          setSelectedWard(mappedWard.ward_name);
          success(language === 'kn' 
            ? `ವಾರ್ಡ್ ಪತ್ತೆಯಾಗಿದೆ: ${mappedWard.ward_name}` 
            : `GPS Locked! Mapped to ${mappedWard.ward_name} (Representative: ${mappedWard.councillor.name})`);
        } else {
          success("GPS location locked successfully!");
        }

        if (!locationName && mappedWard) {
          setLocationName(`Near ${mappedWard.ward_name.split(' - ')[1]}, Shivamogga`);
        }
      },
      (err) => {
        setGeoLocating(false);
        console.warn("GPS lookup denied or unavailable:", err.message);
        // Fallback default coordinates for Shivamogga city center (Ward 12 Ashoka Circle)
        const defaultLat = 13.9299;
        const defaultLng = 75.5681;
        setLatitude(defaultLat);
        setLongitude(defaultLng);
        const defaultWard = identifyWardByGPS(defaultLat, defaultLng);
        if (defaultWard) {
          setDetectedWardInfo(defaultWard);
          setSelectedWard(defaultWard.ward_name);
        }
        info("GPS permission denied. Set default Shivamogga City coordinates (Ashoka Circle Ward 12).");
      },
      { timeout: 10000, enableHighAccuracy: true }
    );
  };

  // Sync ward councillor info if citizen manually selects a ward
  const handleWardSelectChange = (wardName) => {
    setSelectedWard(wardName);
    const matched = getWardByNameOrNumber(wardName);
    if (matched) {
      setDetectedWardInfo(matched);
      if (matched.center && (!latitude || !longitude)) {
        setLatitude(matched.center.lat);
        setLongitude(matched.center.lng);
      }
    }
  };

  // Handle Image Selection and Trigger AI Image Classification
  const handleImageChange = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    // Validate type
    const validFormats = ['image/jpeg', 'image/png', 'image/webp', 'image/jpg'];
    if (!validFormats.includes(file.type)) {
      error("Unsupported file format. Please upload JPEG, PNG, or WebP images.");
      return;
    }

    // Validate size (max 8MB)
    if (file.size > 8 * 1024 * 1024) {
      error("Image file is too large. Maximum allowed size is 8MB.");
      return;
    }

    setImageFile(file);

    // Create preview
    const reader = new FileReader();
    reader.onload = async (event) => {
      setImagePreview(event.target.result);
      
      // Automatically trigger AI classification
      setAiAnalyzing(true);
      setAiResult(null);
      setAiAccepted(false);

      try {
        const result = await classifyCivicImage(file);
        setAiAnalyzing(false);
        if (result.success && result.predicted_category) {
          setAiResult(result);
          setCategory(result.predicted_category);
          setAiAccepted(true);
          if (result.uncertain || result.predicted_category === "Other / Uncertain") {
            info(result.uncertainty_message || "Visual analysis suggests this image may be non-civic or uncertain. Marked as Other / Uncertain.");
          } else {
            success(`AI Detected: ${result.predicted_category} (${Math.round(result.confidence * 100)}% confidence)`);
          }
        } else if (result.offline) {
          setAiResult({
            offline: true,
            message: "AI service is offline. Please select category manually."
          });
          info("AI service is offline. You can select the category manually below.");
        }
      } catch (err) {
        setAiAnalyzing(false);
        console.error("AI Analysis error:", err);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleConfirmAiCategory = () => {
    if (aiResult?.predicted_category) {
      setCategory(aiResult.predicted_category);
      setAiAccepted(true);
      success(`Confirmed category: ${aiResult.predicted_category}`);
    }
  };

  // Endorse / Support Existing Parent Issue instead of duplicate filing
  const handleSupportExistingIssue = (parentIssueNumber) => {
    setSupportingIssue(true);
    const userId = user?.id || (user?.email ? `citizen-${user.email.replace(/[^a-zA-Z0-9]/g, '_')}` : "demo-citizen-id-1");
    
    try {
      const res = supportParentIssue(parentIssueNumber, userId);
      if (res.already_supported) {
        info(language === 'kn' ? "ನೀವು ಈಗಾಗಲೇ ಈ ಸಮಸ್ಯೆಯನ್ನು ಬೆಂಬಲಿಸಿದ್ದೀರಿ." : "You have already endorsed/supported this issue.");
      } else {
        success(language === 'kn' 
          ? `ಸಮಸ್ಯೆ ${parentIssueNumber} ಗೆ ನಿಮ್ಮ ಬೆಂಬಲವನ್ನು ಯಶಸ್ವಿಯಾಗಿ ದಾಖಲಿಸಲಾಗಿದೆ! (ಒಟ್ಟು: ${res.supports_count})` 
          : `Successfully endorsed issue ${parentIssueNumber}! Total citizen endorsements: ${res.supports_count}`);
      }
      
      // Navigate to tracking page with the parent issue reference
      navigate(`/track?ref=${encodeURIComponent(parentIssueNumber)}`);
    } catch (err) {
      error("Failed to endorse issue: " + err.message);
    } finally {
      setSupportingIssue(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (!title.trim()) {
      error("Please enter a descriptive complaint title.");
      return;
    }
    if (!description.trim()) {
      error("Please provide description details.");
      return;
    }
    if (!category) {
      error("Please select or confirm an issue category.");
      return;
    }
    if (!locationName.trim()) {
      error("Please enter the specific landmark or street location.");
      return;
    }

    setIsSubmitting(true);

    const safeCitizenId = user?.id || (user?.email ? `citizen-${user.email.replace(/[^a-zA-Z0-9]/g, '_')}` : "demo-citizen-id-1");
    const safeCitizenName = user?.full_name || "Citizen";
    const safeCitizenEmail = user?.email || "citizen@civicconnect.in";

    try {
      const generatedRef = `CC-SHIV-${new Date().getFullYear()}-${Math.floor(1000 + Math.random() * 9000)}`;
      let finalImageUrl = imagePreview || "https://images.unsplash.com/photo-1515162816999-a0c47dc192f7?auto=format&fit=crop&w=800&q=80";

      // Match parent issue if duplicate detected
      const matchedParentId = duplicateCheckResult?.is_duplicate && duplicateCheckResult?.matched_parent_issue
        ? duplicateCheckResult.matched_parent_issue.issue_number
        : null;

      // 1. If Supabase is connected, upload image to Supabase Storage and insert row
      if (isSupabaseConfigured && supabase) {
        if (imageFile) {
          const fileExt = imageFile.name.split('.').pop();
          const fileName = `${generatedRef}-${Date.now()}.${fileExt}`;
          const { error: uploadError } = await supabase.storage
            .from('complaint-images')
            .upload(fileName, imageFile);

          if (!uploadError) {
            const { data: publicUrlData } = supabase.storage
              .from('complaint-images')
              .getPublicUrl(fileName);
            finalImageUrl = publicUrlData.publicUrl;
          }
        }

        const { data, error: insertError } = await supabase
          .from('complaints')
          .insert([
            {
              complaint_number: generatedRef,
              citizen_id: safeCitizenId,
              title: title.trim(),
              description: description.trim(),
              category,
              image_url: finalImageUrl,
              location_name: `${locationName.trim()}, ${selectedWard}`,
              latitude: latitude || 13.9299,
              longitude: longitude || 75.5681,
              status: 'Pending',
              ai_predicted_category: aiResult?.predicted_category || category,
              ai_confidence: aiResult?.confidence || 0.85,
              parent_issue_id: matchedParentId,
              department: departmentInfo?.name || "Shivamogga City Municipal Corporation"
            }
          ])
          .select()
          .single();

        if (insertError) throw insertError;

        setCreatedComplaint({
          id: data?.id,
          complaint_number: generatedRef,
          title,
          category,
          status: 'Pending',
          location: `${locationName}, ${selectedWard}`,
          parent_issue_id: matchedParentId,
          department: departmentInfo?.name || "Shivamogga City Municipal Corporation",
          ward_number: detectedWardInfo?.ward_number || 12
        });

        // Trigger real-time mobile push notification to Ward Councillor
        dispatchCitizenToCouncillorPush({
          id: data?.id,
          complaint_number: generatedRef,
          title,
          category,
          location_name: `${locationName}, ${selectedWard}`,
          ward_number: detectedWardInfo?.ward_number || 12
        }, detectedWardInfo, departmentInfo);

        success("Grievance registered in Shivamogga Municipal Portal!");
      } else {
        // 2. Local resilient store with strictly isolated citizen ownership
        const newComplaint = {
          id: `shiv-cmp-${Date.now()}`,
          complaint_number: generatedRef,
          citizen_id: safeCitizenId,
          citizen_name: citizenName || safeCitizenName,
          citizen_email: safeCitizenEmail,
          citizen_mobile: citizenMobile,
          title: title.trim(),
          description: description.trim(),
          category,
          image_url: finalImageUrl,
          location_name: `${locationName.trim()}, ${selectedWard}`,
          ward_name: selectedWard,
          ward_number: detectedWardInfo?.ward_number || 12,
          councillor_name: detectedWardInfo?.councillor?.name || "Sri H. C. Yogesh",
          latitude: latitude || 13.9299,
          longitude: longitude || 75.5681,
          status: "Pending",
          ai_predicted_category: aiResult?.predicted_category || category,
          ai_confidence: aiResult?.confidence || 0.88,
          parent_issue_id: matchedParentId,
          department: departmentInfo?.name || "Shivamogga City Municipal Corporation",
          sla_hours: departmentInfo?.slaHours || departmentInfo?.sla_hours || 48,
          admin_remarks: "Complaint received. Ward Councillor and Nodal Officer notified.",
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
          history: [
            {
              previous_status: null,
              new_status: "Pending",
              remarks: `Complaint registered with AI categorization (${category}) & auto-dispatched to ${detectedWardInfo?.councillor?.name || 'Ward Councillor'} & ${departmentInfo?.name || 'Municipal Works'}.`,
              updated_at: new Date().toISOString()
            }
          ]
        };

        saveComplaintForCitizen(newComplaint);
        setCreatedComplaint(newComplaint);

        // Real-time automatic councillor & department notification dispatch (In-App + FCM Push)
        dispatchCouncillorNotification(newComplaint, detectedWardInfo, departmentInfo);
        dispatchCitizenToCouncillorPush(newComplaint, detectedWardInfo, departmentInfo);

        success(`Grievance registered with Reference ID: ${generatedRef}`);
      }
    } catch (err) {
      console.error("Submission failed:", err);
      error(`Submission failed: ${err.message || 'Please check your inputs'}`);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
      {/* Success Modal / Banner */}
      {createdComplaint ? (
        <div className="bg-white rounded-3xl p-8 sm:p-10 shadow-xl border border-gray-200 text-center space-y-6 animate-in fade-in zoom-in-95 duration-200">
          <div className="w-16 h-16 rounded-full bg-emerald-100 text-emerald-600 mx-auto flex items-center justify-center border-2 border-emerald-400">
            <CheckCircle2 className="w-10 h-10" />
          </div>

          <div>
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-karnataka-gold/20 text-gov-navy text-xs font-bold uppercase tracking-wider mb-2">
              <ShieldCheck className="w-4 h-4 text-gov-red" />
              <span>{language === 'kn' ? 'ದೂರು ಯಶಸ್ವಿಯಾಗಿ ದಾಖಲಾಗಿದೆ' : 'Grievance Acknowledged'}</span>
            </div>
            <h2 className="text-2xl sm:text-3xl font-extrabold text-gov-navy mt-1">
              {language === 'kn' ? 'ನಿಮ್ಮ ದೂರು ದಾಖಲಾಗಿದೆ!' : 'Complaint Successfully Submitted!'}
            </h2>
            <p className="text-sm text-gray-600 mt-2 max-w-lg mx-auto">
              {language === 'kn'
                ? `ನಿಮ್ಮ ದೂರನ್ನು ${createdComplaint.department || 'ಶಿವಮೊಗ್ಗ ಮಹಾನಗರ ಪಾಲಿಕೆ'} ಇಲಾಖೆಗೆ ಪರಿಶೀಲನೆಗೆ ರವಾನಿಸಲಾಗಿದೆ.`
                : `Your issue has been routed to ${createdComplaint.department || 'Shivamogga City Municipal Corporation'} for field inspection.`}
            </p>
          </div>

          {/* Reference Card with PDF Download Button */}
          <div className="max-w-md mx-auto bg-gov-gray-bg border-2 border-karnataka-gold/60 rounded-2xl p-5 space-y-3 shadow-inner">
            <p className="text-xs text-gray-500 font-bold uppercase tracking-wider">
              {language === 'kn' ? 'ವಿಶಿಷ್ಟ ದೂರು ಸಂಖ್ಯೆ (Reference ID)' : 'Official Reference Ticket Number'}
            </p>
            <div className="font-mono text-2xl font-black text-gov-navy tracking-wider select-all">
              {createdComplaint.complaint_number}
            </div>
            {createdComplaint.parent_issue_id && (
              <div className="pt-2 border-t border-gray-200 text-xs text-gov-navy flex items-center justify-center gap-1.5">
                <span className="font-medium">Linked to Parent Issue:</span>
                <span className="font-mono font-bold text-gov-red">{createdComplaint.parent_issue_id}</span>
              </div>
            )}
            
            {/* Prominent Download Complaint Acknowledgement PDF Button */}
            <div className="pt-2 border-t border-gray-200">
              <button
                type="button"
                onClick={() => generateComplaintPDF(createdComplaint)}
                className="w-full py-2.5 px-4 rounded-xl bg-gov-navy hover:bg-gov-navy-light text-karnataka-gold font-bold text-xs flex items-center justify-center gap-2 border border-karnataka-gold/50 shadow transition hover:scale-[1.02]"
              >
                <Download className="w-4 h-4 text-karnataka-gold" />
                <span>{language === 'kn' ? 'ದೂರು ಸ್ವೀಕೃತಿ ಪತ್ರ ಡೌನ್‌ಲೋಡ್ (PDF)' : 'Download Complaint Acknowledgement (PDF)'}</span>
              </button>
            </div>

            <p className="text-[11px] text-gray-500">
              Official computer-generated acknowledgement for citizen records.
            </p>
          </div>

          <div className="flex flex-col sm:flex-row justify-center gap-3 pt-2">
            <Link
              to={`/track?ref=${encodeURIComponent(createdComplaint.complaint_number)}`}
              className="px-6 py-3 rounded-xl bg-gov-navy hover:bg-gov-navy-light text-white font-bold text-sm shadow-md transition flex items-center justify-center gap-2 border border-karnataka-gold/40"
            >
              <span>{language === 'kn' ? 'ನೇರ ಸ್ಥಿತಿ ಪರಿಶೀಲಿಸಿ' : 'Track Resolution Live'}</span>
              <ArrowRight className="w-4 h-4 text-karnataka-gold" />
            </Link>

            <button
              onClick={() => {
                setCreatedComplaint(null);
                setTitle('');
                setDescription('');
                setImageFile(null);
                setImagePreview(null);
                setAiResult(null);
                setDuplicateCheckResult(null);
              }}
              className="px-6 py-3 rounded-xl bg-gray-100 hover:bg-gray-200 text-gray-800 font-semibold text-sm transition"
            >
              {language === 'kn' ? 'ಮತ್ತೊಂದು ದೂರು ಸಲ್ಲಿಸಿ' : 'Report Another Grievance'}
            </button>
          </div>
        </div>
      ) : (
        /* Submission Form */
        <div className="space-y-8">
          <div>
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-gov-gray-bg border border-gray-300 text-gov-navy text-xs font-semibold mb-3">
              <Camera className="w-3.5 h-3.5 text-gov-red" />
              <span>{language === 'kn' ? 'ನಾಗರಿಕ ದೂರು ಸಲ್ಲಿಕೆ ವಿಭಾಗ' : 'Module 2 • Citizen Grievance Submission'}</span>
            </div>
            <h1 className="text-3xl font-extrabold text-gov-navy tracking-tight flex items-center gap-3">
              <span>{language === 'kn' ? 'ನಾಗರಿಕ ಸಮಸ್ಯೆ ದೂರು ಸಲ್ಲಿಸಿ' : 'Report a Civic Grievance'}</span>
              <span className="bg-karnataka-red text-white text-xs font-bold px-2 py-0.5 rounded-full">
                Shivamogga
              </span>
            </h1>
            <p className="text-sm text-gray-600 mt-1">
              {language === 'kn'
                ? 'ಸಮಸ್ಯೆಯ ವಿವರ ಮತ್ತು ಛಾಯಾಚಿತ್ರವನ್ನು ಒದಗಿಸಿ. ನಮ್ಮ ಎಐ ವ್ಯವಸ್ಥೆಯು ಸರಿಯಾದ ಇಲಾಖೆಗೆ ತಕ್ಷಣ ವರ್ಗಾಯಿಸುತ್ತದೆ.'
                : 'Provide issue details and a photo. Pretrained CLIP AI categorizes the grievance, and multi-signal detection checks for existing reports.'}
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-8">
            
            {/* Section 1: Photo Upload with AI Categorization */}
            <div className="bg-white rounded-2xl p-6 sm:p-7 border border-gray-200 shadow-sm space-y-5">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-base font-bold text-gov-navy flex items-center gap-2">
                    <Camera className="w-5 h-5 text-gov-red" />
                    <span>{language === 'kn' ? 'ಸಮಸ್ಯೆಯ ಛಾಯಾಚಿತ್ರ ಅಪ್‌ಲೋಡ್' : 'Upload Issue Photograph'}</span>
                  </h3>
                  <p className="text-xs text-gray-500 mt-0.5">JPEG, PNG, or WebP up to 8MB.</p>
                </div>
                <span className="text-[11px] font-semibold text-gov-red bg-red-50 border border-red-200 px-2 py-0.5 rounded">
                  * {language === 'kn' ? 'ಶಿಫಾರಸು ಮಾಡಲಾಗಿದೆ' : 'Recommended'}
                </span>
              </div>

              {/* Upload Dropzone */}
              <div 
                onClick={() => fileInputRef.current?.click()}
                className={`border-2 border-dashed rounded-2xl p-6 sm:p-8 text-center cursor-pointer transition-all ${
                  imagePreview 
                    ? 'border-gov-navy bg-blue-50/20' 
                    : 'border-gray-300 hover:border-gov-navy bg-gray-50/50 hover:bg-gray-100/50'
                }`}
              >
                <input
                  type="file"
                  ref={fileInputRef}
                  onChange={handleImageChange}
                  accept="image/jpeg,image/png,image/webp"
                  className="hidden"
                />

                {imagePreview ? (
                  <div className="space-y-4">
                    <div className="relative inline-block">
                      <img 
                        src={imagePreview} 
                        alt="Preview" 
                        className="max-h-64 rounded-xl object-contain shadow-md mx-auto border border-gray-200" 
                      />
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          fileInputRef.current?.click();
                        }}
                        className="absolute bottom-2 right-2 bg-gov-navy/90 hover:bg-gov-navy text-white text-xs px-3 py-1.5 rounded-lg shadow font-medium flex items-center gap-1.5 backdrop-blur"
                      >
                        <RefreshCw className="w-3.5 h-3.5" />
                        <span>{language === 'kn' ? 'ಚಿತ್ರ ಬದಲಾಯಿಸಿ' : 'Change Photo'}</span>
                      </button>
                    </div>
                    <p className="text-xs text-gray-500 font-medium">{imageFile?.name}</p>
                  </div>
                ) : (
                  <div className="space-y-3">
                    <div className="w-14 h-14 rounded-2xl bg-blue-50 text-gov-navy mx-auto flex items-center justify-center border border-blue-200">
                      <Upload className="w-7 h-7 text-gov-navy" />
                    </div>
                    <div>
                      <p className="text-sm font-bold text-gray-700">
                        {language === 'kn' ? 'ಫೋಟೋ ಆಯ್ಕೆ ಮಾಡಲು ಇಲ್ಲಿ ಕ್ಲಿಕ್ ಮಾಡಿ' : 'Click or drag a photo here to upload'}
                      </p>
                      <p className="text-xs text-gray-400 mt-1">
                        {language === 'kn' ? 'ನೈಜ ಛಾಯಾಚಿತ್ರಗಳು ನಿಖರ ವರ್ಗೀಕರಣಕ್ಕೆ ಸಹಾಯಕ' : 'Genuine photos enable neural CLIP visual classification'}
                      </p>
                    </div>
                  </div>
                )}
              </div>

              {/* AI Classification Live Result Card */}
              {aiAnalyzing && (
                <div className="bg-indigo-50/80 border border-indigo-200 rounded-xl p-4 flex items-center gap-3 animate-pulse">
                  <div className="w-8 h-8 rounded-lg bg-gov-navy text-karnataka-gold flex items-center justify-center shrink-0">
                    <BrainCircuit className="w-5 h-5 animate-spin" />
                  </div>
                  <div>
                    <p className="text-xs font-bold text-gov-navy">
                      {language === 'kn' ? 'ಎಐ ಚಿತ್ರ ವಿಶ್ಲೇಷಣೆ ಪ್ರಗತಿಯಲ್ಲಿದೆ...' : 'AI Visual Recognition in Progress...'}
                    </p>
                    <p className="text-[11px] text-gray-600">
                      Zero-shot neural classification with pretrained CLIP ViT-B/32.
                    </p>
                  </div>
                </div>
              )}

              {aiResult && !aiAnalyzing && (
                aiResult.offline ? (
                  <div className="bg-gray-50 border border-gray-300 rounded-2xl p-4 sm:p-5 flex items-start gap-3">
                    <Info className="w-5 h-5 text-gray-500 shrink-0 mt-0.5" />
                    <div className="space-y-1">
                      <span className="text-xs font-bold text-gray-800">
                        {language === 'kn' ? 'ಎಐ ಸರ್ವೀಸ್ ಆಫ್‌ಲೈನ್' : 'AI Microservice Offline'}
                      </span>
                      <p className="text-xs text-gray-600 leading-relaxed">
                        {language === 'kn'
                          ? 'ಎಐ ಇಮೇಜ್ ಸರ್ವರ್ ಪ್ರಸ್ತುತ ಲಭ್ಯವಿಲ್ಲ. ನೀವು ಕೆಳಗಿನ ಪಟ್ಟಿಯಿಂದ ನೇರವಾಗಿ ವರ್ಗವನ್ನು ಆಯ್ಕೆ ಮಾಡಬಹುದು.'
                          : 'The neural inference service is currently offline. You may proceed normally by selecting the category manually below.'}
                      </p>
                    </div>
                  </div>
                ) : aiResult.uncertain || aiResult.predicted_category === "Other / Uncertain" ? (
                  <div className="bg-amber-50/90 border border-amber-300 rounded-2xl p-4 sm:p-5 space-y-3">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div className="flex items-start gap-2.5">
                        <div className="w-8 h-8 rounded-xl bg-amber-600 text-white flex items-center justify-center shrink-0 shadow-sm mt-0.5">
                          <AlertCircle className="w-4 h-4" />
                        </div>
                        <div>
                          <span className="text-[10px] font-bold text-amber-800 uppercase tracking-wider">
                            AI Detection Notice • {aiResult.model || "CLIP Zero-Shot Transformer"}
                          </span>
                          <div className="flex items-center gap-2 mt-0.5">
                            <span className="text-base font-extrabold text-amber-950">
                              Other / Uncertain
                            </span>
                            <span className="text-xs font-bold text-amber-800 bg-amber-100 px-2 py-0.5 rounded-full border border-amber-200">
                              {Math.round(aiResult.confidence * 100)}% Match
                            </span>
                          </div>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={handleConfirmAiCategory}
                        className="px-3.5 py-1.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold shadow-sm transition flex items-center gap-1.5 self-start sm:self-auto"
                      >
                        <Check className="w-3.5 h-3.5" />
                        <span>Confirm as Other</span>
                      </button>
                    </div>

                    <p className="text-xs text-amber-900 bg-amber-100/70 p-2.5 rounded-xl border border-amber-200/80 leading-relaxed">
                      {aiResult.uncertainty_message || "The visual content does not strongly indicate a known civic infrastructure defect. Please verify or manually select the category below."}
                    </p>
                  </div>
                ) : (
                  <div className="bg-gradient-to-r from-blue-50 to-indigo-50 border border-blue-200 rounded-2xl p-4 sm:p-5 space-y-3">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                      <div className="flex items-center gap-2.5">
                        <div className="w-8 h-8 rounded-xl bg-gov-navy text-karnataka-gold flex items-center justify-center shrink-0 shadow-sm">
                          <Sparkles className="w-4 h-4" />
                        </div>
                        <div>
                          <span className="text-[10px] font-bold text-gov-navy uppercase tracking-wider">
                            AI Model Prediction ({aiResult.model || "CLIP ViT-B/32"})
                          </span>
                          <div className="flex items-center gap-2">
                            <span className="text-base font-extrabold text-gov-navy">
                              {aiResult.predicted_category}
                            </span>
                            <span className="text-xs font-bold text-gov-navy bg-white px-2 py-0.5 rounded-full border border-blue-300">
                              {Math.round(aiResult.confidence * 100)}% Confidence
                            </span>
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={handleConfirmAiCategory}
                          className="px-3.5 py-1.5 rounded-xl bg-gov-navy hover:bg-gov-navy-light text-white text-xs font-bold shadow-sm transition flex items-center gap-1.5 border border-karnataka-gold/40"
                        >
                          <Check className="w-3.5 h-3.5 text-karnataka-gold" />
                          <span>Accept AI Suggestion</span>
                        </button>
                      </div>
                    </div>
                  </div>
                )
              )}
            </div>

            {/* PRE-SUBMISSION DUPLICATE WARNING MODAL / CARD (Phase 4 Requirement) */}
            {duplicateCheckResult && duplicateCheckResult.is_duplicate && !dismissDuplicateWarning && (
              <div className="bg-gradient-to-br from-amber-50 to-orange-50 border-2 border-amber-400 rounded-2xl p-6 shadow-md space-y-4 animate-in fade-in">
                <div className="flex items-start gap-3">
                  <div className="w-10 h-10 rounded-xl bg-amber-500 text-white flex items-center justify-center shrink-0 shadow">
                    <AlertTriangle className="w-6 h-6" />
                  </div>
                  <div className="flex-1">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-extrabold uppercase tracking-wider text-amber-800 bg-amber-200/80 px-2 py-0.5 rounded">
                        {language === 'kn' ? 'ಸಂಭಾವ್ಯ ನಕಲು ದೂರು ಎಚ್ಚರಿಕೆ' : 'Potential Duplicate Grievance Detected'}
                      </span>
                      <span className="text-xs font-bold text-amber-900">
                        {duplicateCheckResult.match_percentage}% Similarity
                      </span>
                    </div>

                    <h4 className="text-base font-extrabold text-amber-950 mt-1">
                      {language === 'kn' 
                        ? 'ಈ ಪ್ರದೇಶದಲ್ಲಿ ಇದೇ ರೀತಿಯ ಸಮಸ್ಯೆಯನ್ನು ಈಗಾಗಲೇ ವರದಿ ಮಾಡಲಾಗಿದೆ.' 
                        : 'An issue similar to yours may already have been reported in this area.'}
                    </h4>

                    <p className="text-xs text-amber-800 mt-1">
                      {duplicateCheckResult.explanation}
                    </p>
                  </div>
                </div>

                {/* Matched Issue Box */}
                {duplicateCheckResult.matched_parent_issue && (
                  <div className="bg-white rounded-xl p-4 border border-amber-300 space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="font-mono text-xs font-bold text-gov-red">
                        Parent Issue #{duplicateCheckResult.matched_parent_issue.issue_number}
                      </span>
                      <span className="text-[11px] font-semibold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200">
                        Status: {duplicateCheckResult.matched_parent_issue.status}
                      </span>
                    </div>
                    <p className="text-xs font-bold text-gray-900">
                      {duplicateCheckResult.matched_parent_issue.title}
                    </p>
                    <p className="text-[11px] text-gray-600 line-clamp-2">
                      {duplicateCheckResult.matched_parent_issue.description}
                    </p>
                    <div className="flex items-center gap-4 text-[11px] text-gray-500 pt-1 border-t border-gray-100">
                      <span>Location: {duplicateCheckResult.matched_parent_issue.location_name}</span>
                      <span>Endorsements: {duplicateCheckResult.matched_parent_issue.supports_count || 1} citizens</span>
                      {duplicateCheckResult.distance_meters !== null && (
                        <span>Distance: ~{Math.round(duplicateCheckResult.distance_meters)}m away</span>
                      )}
                    </div>
                  </div>
                )}

                {/* Actions: Endorse existing vs Proceed with distinct */}
                <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-end gap-2.5 pt-2">
                  <button
                    type="button"
                    onClick={() => setDismissDuplicateWarning(true)}
                    className="px-4 py-2 rounded-xl bg-white hover:bg-gray-100 text-gray-700 text-xs font-bold border border-gray-300 transition"
                  >
                    {language === 'kn' ? 'ಪ್ರತ್ಯೇಕ ದೂರು ಎಂದು ಮುಂದುವರಿಸಿ' : 'Submit as a Distinct Grievance'}
                  </button>

                  {duplicateCheckResult.matched_parent_issue && (
                    <button
                      type="button"
                      disabled={supportingIssue}
                      onClick={() => handleSupportExistingIssue(duplicateCheckResult.matched_parent_issue.issue_number)}
                      className="px-4 py-2 rounded-xl bg-gov-red hover:bg-red-700 text-white text-xs font-bold shadow transition flex items-center justify-center gap-1.5"
                    >
                      <ThumbsUp className="w-3.5 h-3.5" />
                      <span>
                        {language === 'kn' ? 'ಈ ಸಮಸ್ಯೆಯನ್ನು ಬೆಂಬಲಿಸಿ (Endorse)' : 'Endorse / Support This Existing Issue'}
                      </span>
                    </button>
                  )}
                </div>
              </div>
            )}

            {/* Section 2: Issue Details */}
            <div className="bg-white rounded-2xl p-6 sm:p-7 border border-gray-200 shadow-sm space-y-5">
              <h3 className="text-base font-bold text-gov-navy flex items-center gap-2">
                <Building2 className="w-5 h-5 text-gov-red" />
                <span>{language === 'kn' ? 'ದೂರಿನ ವಿವರಗಳು' : 'Complaint Particulars & Department Routing'}</span>
              </h3>

              {/* Title */}
              <div>
                <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-1.5">
                  {language === 'kn' ? 'ದೂರಿನ ಶೀರ್ಷಿಕೆ *' : 'Complaint Title *'}
                </label>
                <input
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder={
                    language === 'kn'
                      ? 'ಉದಾ. ಅಶೋಕ ವೃತ್ತದ ಬಳಿ ರಸ್ತೆ ಗುಂಡಿ'
                      : 'e.g. Hazardous Pothole near Ashoka Circle Junction'
                  }
                  className="w-full px-4 py-2.5 rounded-xl border border-gray-300 text-sm focus:outline-none focus:ring-2 focus:ring-gov-navy text-gray-800"
                  required
                />
              </div>

              {/* Category Selection */}
              <div>
                <div className="flex justify-between items-center mb-1.5">
                  <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider">
                    {language === 'kn' ? 'ಸಮಸ್ಯೆಯ ವರ್ಗ *' : 'Grievance Category *'}
                  </label>
                  {category && (
                    <span className="text-xs font-semibold text-gov-red">
                      Selected: {category}
                    </span>
                  )}
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                  {CATEGORIES.map((cat) => (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setCategory(cat)}
                      className={`px-3 py-2.5 rounded-xl text-xs font-bold border transition-all text-left flex items-center justify-between ${
                        category === cat
                          ? 'bg-gov-navy text-white border-gov-navy shadow-sm'
                          : 'bg-gray-50 text-gray-700 border-gray-200 hover:border-gray-300 hover:bg-gray-100'
                      }`}
                    >
                      <span>{cat}</span>
                      {category === cat && <Check className="w-4 h-4 text-karnataka-gold" />}
                    </button>
                  ))}
                </div>
              </div>

              {/* Department Auto-Routing preview */}
              {departmentInfo && (
                <div className="bg-blue-50/70 border border-blue-200 rounded-xl p-3.5 flex items-center justify-between text-xs">
                  <div className="flex items-center gap-2">
                    <span className="w-2.5 h-2.5 rounded-full bg-blue-600"></span>
                    <div>
                      <span className="font-bold text-gov-navy">
                        {language === 'kn' ? 'ಸ್ವಯಂಚಾಲಿತ ಇಲಾಖೆ ಹಂಚಿಕೆ:' : 'Assigned Karnataka Department:'}
                      </span>
                      <span className="text-gray-700 ml-1.5 font-medium">{departmentInfo.name}</span>
                    </div>
                  </div>
                  <div className="text-gray-500 font-mono text-[11px]">
                    SLA: {departmentInfo.sla_hours} hrs
                  </div>
                </div>
              )}

              {/* Description */}
              <div>
                <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-1.5">
                  {language === 'kn' ? 'ವಿವರವಾದ ವಿವರಣೆ *' : 'Detailed Description *'}
                </label>
                <textarea
                  rows={4}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder={
                    language === 'kn'
                      ? 'ಸಮಸ್ಯೆಯ ತೀವ್ರತೆ, ಎಷ್ಟು ದಿನಗಳಿಂದ ಇದೆ ಮತ್ತು ಸಂಚಾರಕ್ಕೆ ಆಗುತ್ತಿರುವ ಅಡಚಣೆಯನ್ನು ಬರೆಯಿರಿ...'
                      : 'Describe the severity, how long the problem has persisted, and any hazards to traffic or pedestrians...'
                  }
                  className="w-full px-4 py-2.5 rounded-xl border border-gray-300 text-sm focus:outline-none focus:ring-2 focus:ring-gov-navy text-gray-800"
                  required
                />
              </div>
            </div>

            {/* Section 3: Location & Geotagging with Ward Councillor Identification */}
            <div className="bg-white rounded-2xl p-6 sm:p-7 border border-gray-200 shadow-sm space-y-5">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-base font-bold text-gov-navy flex items-center gap-2">
                    <MapPin className="w-5 h-5 text-gov-red" />
                    <span>{language === 'kn' ? 'ಸ್ಥಳ ಮತ್ತು ವಾರ್ಡ್ ವಿವರ' : 'Location & GPS Ward Identification'}</span>
                  </h3>
                  <p className="text-xs text-gray-500 mt-0.5">
                    {language === 'kn' ? 'ಶಿವಮೊಗ್ಗ ಮಹಾನಗರ ಪಾಲಿಕೆ ವ್ಯಾಪ್ತಿ' : 'Shivamogga City Corporation jurisdiction with automated councillor mapping.'}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={handleDetectLocation}
                  disabled={geoLocating}
                  className="px-3.5 py-1.5 rounded-xl bg-blue-50 hover:bg-blue-100 text-gov-navy border border-blue-200 text-xs font-bold transition flex items-center gap-1.5"
                >
                  <MapPin className={`w-3.5 h-3.5 text-gov-red ${geoLocating ? 'animate-bounce' : ''}`} />
                  <span>{geoLocating ? 'Detecting...' : (language === 'kn' ? 'ಜಿಪಿಎಸ್ ಪತ್ತೆ (Detect GPS)' : 'Detect GPS Ward')}</span>
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {/* Municipal Ward Selector */}
                <div>
                  <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-1.5">
                    {language === 'kn' ? 'ಪಾಲಿಕೆ ವಾರ್ಡ್ *' : 'Municipal Ward *'}
                  </label>
                  <select
                    value={selectedWard}
                    onChange={(e) => handleWardSelectChange(e.target.value)}
                    className="w-full px-4 py-2.5 rounded-xl border border-gray-300 text-sm focus:outline-none focus:ring-2 focus:ring-gov-navy text-gray-800 bg-white"
                  >
                    {SHIVAMOGGA_WARDS.map((w) => (
                      <option key={w} value={w}>{w}</option>
                    ))}
                  </select>
                </div>

                {/* Specific Landmark / Street */}
                <div>
                  <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-1.5">
                    {language === 'kn' ? 'ಪ್ರಮುಖ ಸ್ಥಳ / ರಸ್ತೆ ವಿಳಾಸ *' : 'Landmark / Street Address *'}
                  </label>
                  <input
                    type="text"
                    value={locationName}
                    onChange={(e) => setLocationName(e.target.value)}
                    placeholder="e.g. Opposite Karnataka Bank, 4th Cross"
                    className="w-full px-4 py-2.5 rounded-xl border border-gray-300 text-sm focus:outline-none focus:ring-2 focus:ring-gov-navy text-gray-800"
                    required
                  />
                </div>
              </div>

              {/* Coordinates Preview */}
              <div className="bg-gray-50 p-3 rounded-xl border border-gray-200 text-xs flex flex-col sm:flex-row justify-between sm:items-center gap-2">
                <span className="text-gray-600 font-medium">
                  {latitude && longitude ? (
                    <span className="text-gov-navy font-bold">
                      GPS Geotagged: {latitude}° N, {longitude}° E {detectedWardInfo?.match_type === 'exact_bounds' ? '(Verified Ward Boundary)' : ''}
                    </span>
                  ) : (
                    <span>Click "Detect GPS Ward" to attach exact satellite coordinates to this grievance.</span>
                  )}
                </span>
                {latitude && longitude && (
                  <a
                    href={`https://www.google.com/maps?q=${latitude},${longitude}`}
                    target="_blank"
                    rel="noreferrer"
                    className="text-gov-red hover:underline font-semibold flex items-center gap-1"
                  >
                    <span>Preview on Map</span>
                    <ExternalLink className="w-3 h-3" />
                  </a>
                )}
              </div>

              {/* Dedicated Section: Your Ward Representative (Prompt Requirement 3.B) */}
              {detectedWardInfo && detectedWardInfo.councillor ? (
                <div className="bg-gradient-to-br from-amber-50/90 to-yellow-50/70 border-2 border-karnataka-gold/70 rounded-2xl p-5 shadow-xs space-y-3 animate-in fade-in">
                  <div className="flex items-center justify-between border-b border-amber-200/80 pb-2">
                    <div className="flex items-center gap-2">
                      <UserCheck className="w-4 h-4 text-gov-red" />
                      <span className="text-xs font-extrabold uppercase tracking-wider text-gov-navy">
                        {language === 'kn' ? 'ನಿಮ್ಮ ವಾರ್ಡ್ ಪ್ರತಿನಿಧಿ' : 'Your Ward Representative'}
                      </span>
                    </div>
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-karnataka-gold/40 text-gov-navy">
                      Ward {detectedWardInfo.ward_number}
                    </span>
                  </div>

                  <div className="flex flex-col sm:flex-row items-start sm:items-center gap-4">
                    <img 
                      src={detectedWardInfo.councillor.photo_url} 
                      alt={detectedWardInfo.councillor.name} 
                      className="w-14 h-14 rounded-2xl object-cover border-2 border-karnataka-gold shadow-sm shrink-0"
                    />

                    <div className="space-y-0.5 flex-1">
                      <h4 className="text-sm font-black text-gov-navy">
                        {detectedWardInfo.councillor.name}
                      </h4>
                      <p className="text-xs text-gov-red font-bold">
                        {detectedWardInfo.councillor.designation} &bull; {detectedWardInfo.zone}
                      </p>
                      <div className="flex flex-wrap items-center gap-3 text-[11px] text-gray-600 pt-1">
                        <span className="flex items-center gap-1 font-mono font-semibold text-emerald-800">
                          <Phone className="w-3 h-3" />
                          <span>{detectedWardInfo.councillor.phone}</span>
                        </span>
                        <span>&bull;</span>
                        <span className="truncate max-w-[280px]">{detectedWardInfo.councillor.office_address}</span>
                      </div>
                    </div>
                  </div>

                  <div className="p-2.5 rounded-xl bg-white/80 border border-amber-200 text-[11px] text-gray-700 flex items-center gap-2">
                    <ShieldCheck className="w-4 h-4 text-gov-red shrink-0" />
                    <span>
                      "Your complaint will be routed to the concerned department and the authorized representative responsible for your ward."
                    </span>
                  </div>
                </div>
              ) : (
                <div className="bg-gray-50 border border-gray-200 rounded-xl p-3 text-xs text-gray-500">
                  Representative information currently unavailable for this area.
                </div>
              )}
            </div>

            {/* Submission Button */}
            <div className="pt-2">
              <button
                type="submit"
                disabled={isSubmitting}
                className="w-full py-4 rounded-2xl bg-gradient-to-r from-gov-navy to-gov-navy-light hover:brightness-110 text-white font-extrabold text-base shadow-lg transition-all disabled:opacity-70 flex items-center justify-center gap-2 border border-karnataka-gold/40"
              >
                {isSubmitting ? (
                  <>
                    <RefreshCw className="w-5 h-5 animate-spin text-karnataka-gold" />
                    <span>
                      {language === 'kn' 
                        ? 'ದೂರನ್ನು ಮಹಾನಗರ ಪಾಲಿಕೆಯಲ್ಲಿ ದಾಖಲಿಸಲಾಗುತ್ತಿದೆ...' 
                        : 'Registering Grievance with Shivamogga Municipal Corporation...'}
                    </span>
                  </>
                ) : (
                  <>
                    <span>
                      {language === 'kn' 
                        ? 'ದೂರನ್ನು ಮಹಾನಗರ ಪಾಲಿಕೆಗೆ ಸಲ್ಲಿಸಿ' 
                        : 'Submit Grievance to Municipal Authorities'}
                    </span>
                    <ArrowRight className="w-5 h-5 text-karnataka-gold" />
                  </>
                )}
              </button>
              <p className="text-[11px] text-center text-gray-500 mt-2">
                Submissions generate an immutable grievance reference number under Shivamogga civic records.
              </p>
            </div>

          </form>
        </div>
      )}
    </div>
  );
};
export default ReportIssuePage;
