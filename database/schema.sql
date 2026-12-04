-- ==============================================================================
-- CIVICCONNECT 2.0 DATABASE SCHEMA & SECURITY POLICIES
-- Target Jurisdiction: Shivamogga, Karnataka, India
-- Purpose: Karnataka Smart Civic Governance & AI-Assistance Platform
-- Features: Genuine CLIP Classification, Parent Issues, Multi-Signal Duplicates,
--           Citizen Endorsements, Department Routing, and Role-Based Access Control
-- ==============================================================================

CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- ------------------------------------------------------------------------------
-- 1. PROFILES TABLE (Linked with Supabase auth.users)
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.profiles (
    id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
    full_name TEXT NOT NULL,
    email TEXT UNIQUE NOT NULL,
    phone TEXT,
    role TEXT NOT NULL DEFAULT 'citizen' CHECK (role IN ('citizen', 'admin')),
    ward_number TEXT,
    preferred_language TEXT DEFAULT 'en' CHECK (preferred_language IN ('en', 'kn')),
    created_at TIMESTAMPTZ DEFAULT TIMEZONE('utc'::text, NOW()) NOT NULL,
    updated_at TIMESTAMPTZ DEFAULT TIMEZONE('utc'::text, NOW()) NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_profiles_role ON public.profiles(role);
CREATE INDEX IF NOT EXISTS idx_profiles_email ON public.profiles(email);

-- ------------------------------------------------------------------------------
-- 2. PARENT ISSUES TABLE (Underlying Master Civic Issues with Linked Reports)
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.parent_issues (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    issue_code TEXT UNIQUE NOT NULL, -- e.g. CC-ISSUE-1001
    title TEXT NOT NULL,
    category TEXT NOT NULL CHECK (
        category IN ('Road Damage', 'Garbage Overflow', 'Drainage and Sewage', 'Broken Streetlights', 'Water Leakage', 'Other / Uncertain')
    ),
    department TEXT NOT NULL,
    location_name TEXT NOT NULL,
    latitude DOUBLE PRECISION,
    longitude DOUBLE PRECISION,
    status TEXT NOT NULL DEFAULT 'In Progress' CHECK (
        status IN ('Pending', 'In Progress', 'Resolved')
    ),
    priority TEXT NOT NULL DEFAULT 'High' CHECK (
        priority IN ('Low', 'Medium', 'High', 'Critical')
    ),
    supporters_count INTEGER NOT NULL DEFAULT 1,
    admin_notes TEXT,
    created_at TIMESTAMPTZ DEFAULT TIMEZONE('utc'::text, NOW()) NOT NULL,
    updated_at TIMESTAMPTZ DEFAULT TIMEZONE('utc'::text, NOW()) NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_parent_issues_category ON public.parent_issues(category);
CREATE INDEX IF NOT EXISTS idx_parent_issues_status ON public.parent_issues(status);
CREATE INDEX IF NOT EXISTS idx_parent_issues_location ON public.parent_issues(latitude, longitude);

-- ------------------------------------------------------------------------------
-- 3. COMPLAINTS TABLE (Individual Citizen Reports)
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.complaints (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    complaint_number TEXT UNIQUE NOT NULL, -- e.g. CC-SHIV-2026-1001
    citizen_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    parent_issue_id UUID REFERENCES public.parent_issues(id) ON DELETE SET NULL,
    title TEXT NOT NULL,
    description TEXT NOT NULL,
    category TEXT NOT NULL CHECK (
        category IN ('Road Damage', 'Garbage Overflow', 'Drainage and Sewage', 'Broken Streetlights', 'Water Leakage', 'Other / Uncertain')
    ),
    department TEXT NOT NULL DEFAULT 'Public Works & Road Infrastructure Division (PWD)',
    priority TEXT NOT NULL DEFAULT 'Medium' CHECK (
        priority IN ('Low', 'Medium', 'High', 'Critical')
    ),
    image_url TEXT,
    location_name TEXT NOT NULL,
    latitude DOUBLE PRECISION,
    longitude DOUBLE PRECISION,
    location_accuracy DOUBLE PRECISION,
    gps_captured_at TIMESTAMPTZ,
    image_source TEXT DEFAULT 'upload',
    status TEXT NOT NULL DEFAULT 'Pending' CHECK (
        status IN ('Pending', 'In Progress', 'Resolved')
    ),
    ai_predicted_category TEXT,
    ai_confidence DOUBLE PRECISION,
    ai_classification_status TEXT,
    is_category_corrected BOOLEAN DEFAULT FALSE,
    admin_remarks TEXT,
    supports_count INTEGER NOT NULL DEFAULT 0,
    created_at TIMESTAMPTZ DEFAULT TIMEZONE('utc'::text, NOW()) NOT NULL,
    updated_at TIMESTAMPTZ DEFAULT TIMEZONE('utc'::text, NOW()) NOT NULL
);

-- Safe idempotent column additions for existing deployments
ALTER TABLE public.complaints ADD COLUMN IF NOT EXISTS location_accuracy DOUBLE PRECISION;
ALTER TABLE public.complaints ADD COLUMN IF NOT EXISTS gps_captured_at TIMESTAMPTZ;
ALTER TABLE public.complaints ADD COLUMN IF NOT EXISTS image_source TEXT DEFAULT 'upload';
ALTER TABLE public.complaints ADD COLUMN IF NOT EXISTS ai_classification_status TEXT;
ALTER TABLE public.complaints ADD COLUMN IF NOT EXISTS is_category_corrected BOOLEAN DEFAULT FALSE;

CREATE INDEX IF NOT EXISTS idx_complaints_citizen ON public.complaints(citizen_id);
CREATE INDEX IF NOT EXISTS idx_complaints_parent ON public.complaints(parent_issue_id);
CREATE INDEX IF NOT EXISTS idx_complaints_status ON public.complaints(status);
CREATE INDEX IF NOT EXISTS idx_complaints_category ON public.complaints(category);
CREATE INDEX IF NOT EXISTS idx_complaints_created ON public.complaints(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_complaints_number ON public.complaints(complaint_number);

-- ------------------------------------------------------------------------------
-- 4. CITIZEN ISSUE SUPPORTS (Endorsement Table - Prevents Duplicate Upvotes)
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.issue_supports (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    parent_issue_id UUID NOT NULL REFERENCES public.parent_issues(id) ON DELETE CASCADE,
    citizen_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    created_at TIMESTAMPTZ DEFAULT TIMEZONE('utc'::text, NOW()) NOT NULL,
    UNIQUE (parent_issue_id, citizen_id)
);

CREATE INDEX IF NOT EXISTS idx_supports_issue ON public.issue_supports(parent_issue_id);
CREATE INDEX IF NOT EXISTS idx_supports_citizen ON public.issue_supports(citizen_id);

-- ------------------------------------------------------------------------------
-- 5. COMPLAINT STATUS HISTORY AUDIT LOG
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.complaint_status_history (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    complaint_id UUID NOT NULL REFERENCES public.complaints(id) ON DELETE CASCADE,
    previous_status TEXT,
    new_status TEXT NOT NULL CHECK (new_status IN ('Pending', 'In Progress', 'Resolved')),
    remarks TEXT,
    updated_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ DEFAULT TIMEZONE('utc'::text, NOW()) NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_history_complaint ON public.complaint_status_history(complaint_id);
CREATE INDEX IF NOT EXISTS idx_history_created ON public.complaint_status_history(created_at DESC);

-- ------------------------------------------------------------------------------
-- 6. AUTOMATED SEQUENCES & TRIGGERS
-- ------------------------------------------------------------------------------
CREATE SEQUENCE IF NOT EXISTS complaint_ref_seq START WITH 1001;
CREATE SEQUENCE IF NOT EXISTS parent_issue_ref_seq START WITH 1001;

CREATE OR REPLACE FUNCTION generate_complaint_reference()
RETURNS TRIGGER AS $$
BEGIN
    IF NEW.complaint_number IS NULL OR NEW.complaint_number = '' THEN
        NEW.complaint_number := 'CC-SHIV-' || TO_CHAR(NOW(), 'YYYY') || '-' || LPAD(NEXTVAL('complaint_ref_seq')::TEXT, 4, '0');
    END IF;
    NEW.updated_at := TIMEZONE('utc'::text, NOW());
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trigger_generate_complaint_reference ON public.complaints;
CREATE TRIGGER trigger_generate_complaint_reference
BEFORE INSERT ON public.complaints
FOR EACH ROW
EXECUTE FUNCTION generate_complaint_reference();

-- Automatic profile creation on auth signup
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER AS $$
BEGIN
    INSERT INTO public.profiles (id, full_name, email, role)
    VALUES (
        NEW.id,
        COALESCE(NEW.raw_user_meta_data->>'full_name', split_part(NEW.email, '@', 1)),
        NEW.email,
        COALESCE(NEW.raw_user_meta_data->>'role', 'citizen')
    )
    ON CONFLICT (id) DO UPDATE
    SET full_name = EXCLUDED.full_name,
        email = EXCLUDED.email;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
AFTER INSERT ON auth.users
FOR EACH ROW
EXECUTE FUNCTION public.handle_new_user();

-- Automatic status history tracking
CREATE OR REPLACE FUNCTION public.handle_complaint_status_change()
RETURNS TRIGGER AS $$
BEGIN
    IF (TG_OP = 'INSERT') THEN
        INSERT INTO public.complaint_status_history (
            complaint_id,
            previous_status,
            new_status,
            remarks,
            updated_by
        ) VALUES (
            NEW.id,
            NULL,
            NEW.status,
            'Initial complaint submission registered with department assignment.',
            NEW.citizen_id
        );
    ELSIF (TG_OP = 'UPDATE' AND OLD.status IS DISTINCT FROM NEW.status) THEN
        INSERT INTO public.complaint_status_history (
            complaint_id,
            previous_status,
            new_status,
            remarks,
            updated_by
        ) VALUES (
            NEW.id,
            OLD.status,
            NEW.status,
            COALESCE(NEW.admin_remarks, 'Status updated by municipal department officer.'),
            auth.uid()
        );
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

DROP TRIGGER IF EXISTS on_complaint_status_change ON public.complaints;
CREATE TRIGGER on_complaint_status_change
AFTER INSERT OR UPDATE ON public.complaints
FOR EACH ROW
EXECUTE FUNCTION public.handle_complaint_status_change();

-- ------------------------------------------------------------------------------
-- 7. ROW LEVEL SECURITY (RLS) POLICIES
-- ------------------------------------------------------------------------------
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.complaints ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.parent_issues ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.issue_supports ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.complaint_status_history ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS BOOLEAN AS $$
BEGIN
    RETURN EXISTS (
        SELECT 1 FROM public.profiles
        WHERE id = auth.uid() AND role = 'admin'
    );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Profiles: Own profile or admin
DROP POLICY IF EXISTS "Users can view own profile" ON public.profiles;
CREATE POLICY "Users can view own profile" ON public.profiles FOR SELECT
    USING (auth.uid() = id OR public.is_admin());

DROP POLICY IF EXISTS "Users can update own profile" ON public.profiles;
CREATE POLICY "Users can update own profile" ON public.profiles FOR UPDATE
    USING (auth.uid() = id);

-- Complaints: Strict Isolation (Citizens view own complaints, Admins view all)
DROP POLICY IF EXISTS "Complaints view policy" ON public.complaints;
CREATE POLICY "Complaints view policy" ON public.complaints FOR SELECT
    USING (auth.uid() = citizen_id OR public.is_admin());

DROP POLICY IF EXISTS "Citizens can create complaints" ON public.complaints;
CREATE POLICY "Citizens can create complaints" ON public.complaints FOR INSERT
    WITH CHECK (auth.uid() = citizen_id);

DROP POLICY IF EXISTS "Only admins can update complaints" ON public.complaints;
CREATE POLICY "Only admins can update complaints" ON public.complaints FOR UPDATE
    USING (public.is_admin()) WITH CHECK (public.is_admin());

-- Parent Issues: Public read access for community awareness; admin write access
DROP POLICY IF EXISTS "Public can view parent issues" ON public.parent_issues;
CREATE POLICY "Public can view parent issues" ON public.parent_issues FOR SELECT
    USING (true);

DROP POLICY IF EXISTS "Admins can manage parent issues" ON public.parent_issues;
CREATE POLICY "Admins can manage parent issues" ON public.parent_issues FOR ALL
    USING (public.is_admin()) WITH CHECK (public.is_admin());

-- Issue Supports: Authenticated citizens can view and add support
DROP POLICY IF EXISTS "Anyone can view support counts" ON public.issue_supports;
CREATE POLICY "Anyone can view support counts" ON public.issue_supports FOR SELECT
    USING (true);

DROP POLICY IF EXISTS "Citizens can add issue support" ON public.issue_supports;
CREATE POLICY "Citizens can add issue support" ON public.issue_supports FOR INSERT
    WITH CHECK (auth.uid() = citizen_id);

-- Secure Single-Ticket Lookup for Public Tracking (Without Exposing the Table)
CREATE OR REPLACE FUNCTION public.track_complaint_by_reference(lookup_ref TEXT)
RETURNS SETOF public.complaints AS $$
BEGIN
    RETURN QUERY
    SELECT * FROM public.complaints
    WHERE UPPER(complaint_number) = UPPER(TRIM(lookup_ref))
    LIMIT 1;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- ==============================================================================
-- 7. REAL-TIME MOBILE & WEB PUSH NOTIFICATIONS (FCM)
-- Supports: Android Devices, Web Push, Targeted Councillor & CDO Routing, Delivery Audit
-- ==============================================================================

-- ------------------------------------------------------------------------------
-- 7.1 DEVICE TOKENS TABLE
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.device_tokens (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE,
    user_role TEXT NOT NULL CHECK (user_role IN ('citizen', 'councillor', 'admin', 'department')),
    fcm_token TEXT UNIQUE NOT NULL,
    device_type TEXT NOT NULL CHECK (device_type IN ('android', 'web', 'ios')),
    token_status TEXT NOT NULL DEFAULT 'active' CHECK (token_status IN ('active', 'revoked', 'expired')),
    ward_number INTEGER, -- Set for councillors (e.g. 12) to enable immediate ward targeting
    department_code TEXT, -- Set for CDOs (e.g. 'PWD', 'SWM', 'MESCOM', 'KUWSDB')
    created_at TIMESTAMPTZ DEFAULT TIMEZONE('utc'::text, NOW()) NOT NULL,
    last_updated TIMESTAMPTZ DEFAULT TIMEZONE('utc'::text, NOW()) NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_device_tokens_user ON public.device_tokens(user_id);
CREATE INDEX IF NOT EXISTS idx_device_tokens_role ON public.device_tokens(user_role);
CREATE INDEX IF NOT EXISTS idx_device_tokens_ward ON public.device_tokens(ward_number) WHERE user_role = 'councillor';
CREATE INDEX IF NOT EXISTS idx_device_tokens_dept ON public.device_tokens(department_code) WHERE user_role IN ('admin', 'department');
CREATE INDEX IF NOT EXISTS idx_device_tokens_active ON public.device_tokens(token_status) WHERE token_status = 'active';

-- ------------------------------------------------------------------------------
-- 7.2 NOTIFICATION HISTORY TABLE
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.notification_history (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    complaint_id UUID REFERENCES public.complaints(id) ON DELETE CASCADE,
    complaint_number TEXT NOT NULL,
    sender_role TEXT NOT NULL CHECK (sender_role IN ('system', 'citizen', 'councillor', 'admin')),
    receiver_user_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
    receiver_role TEXT NOT NULL CHECK (receiver_role IN ('councillor', 'admin', 'department', 'citizen')),
    target_ward INTEGER,
    target_department TEXT,
    title TEXT NOT NULL,
    message TEXT NOT NULL,
    route_url TEXT, -- Client route (e.g. '/councillor?ref=CC-SHIV-2026-1001' or '/admin?ref=CC-SHIV-2026-1001')
    delivery_status TEXT NOT NULL DEFAULT 'pending' CHECK (delivery_status IN ('pending', 'delivered', 'failed', 'offline_queued')),
    fcm_message_id TEXT,
    error_details TEXT,
    created_at TIMESTAMPTZ DEFAULT TIMEZONE('utc'::text, NOW()) NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_notif_complaint ON public.notification_history(complaint_id);
CREATE INDEX IF NOT EXISTS idx_notif_receiver ON public.notification_history(receiver_user_id);
CREATE INDEX IF NOT EXISTS idx_notif_role_ward ON public.notification_history(receiver_role, target_ward);
CREATE INDEX IF NOT EXISTS idx_notif_created ON public.notification_history(created_at DESC);

-- ------------------------------------------------------------------------------
-- 7.3 ROW LEVEL SECURITY (RLS) FOR NOTIFICATIONS
-- ------------------------------------------------------------------------------
ALTER TABLE public.device_tokens ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notification_history ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users can insert their own device tokens" ON public.device_tokens;
CREATE POLICY "Users can insert their own device tokens"
ON public.device_tokens FOR INSERT
WITH CHECK (auth.uid() = user_id OR auth.uid() IS NULL);

DROP POLICY IF EXISTS "Users can view their own device tokens" ON public.device_tokens;
CREATE POLICY "Users can view their own device tokens"
ON public.device_tokens FOR SELECT
USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can update their own device tokens" ON public.device_tokens;
CREATE POLICY "Users can update their own device tokens"
ON public.device_tokens FOR UPDATE
USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can delete their own device tokens" ON public.device_tokens;
CREATE POLICY "Users can delete their own device tokens"
ON public.device_tokens FOR DELETE
USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can view notifications directed to them" ON public.notification_history;
CREATE POLICY "Users can view notifications directed to them"
ON public.notification_history FOR SELECT
USING (
    auth.uid() = receiver_user_id
    OR (auth.jwt()->>'role' IN ('service_role', 'admin'))
);

-- ------------------------------------------------------------------------------
-- 7.4 HELPER FUNCTION: REGISTER OR REFRESH DEVICE TOKEN
-- ------------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.upsert_device_token(
    p_user_id UUID,
    p_user_role TEXT,
    p_fcm_token TEXT,
    p_device_type TEXT,
    p_ward_number INTEGER DEFAULT NULL,
    p_department_code TEXT DEFAULT NULL
)
RETURNS UUID AS $$
DECLARE
    v_token_id UUID;
BEGIN
    INSERT INTO public.device_tokens (
        user_id,
        user_role,
        fcm_token,
        device_type,
        token_status,
        ward_number,
        department_code,
        last_updated
    )
    VALUES (
        p_user_id,
        p_user_role,
        p_fcm_token,
        p_device_type,
        'active',
        p_ward_number,
        p_department_code,
        NOW()
    )
    ON CONFLICT (fcm_token) DO UPDATE
    SET user_id = EXCLUDED.user_id,
        user_role = EXCLUDED.user_role,
        device_type = EXCLUDED.device_type,
        token_status = 'active',
        ward_number = COALESCE(EXCLUDED.ward_number, public.device_tokens.ward_number),
        department_code = COALESCE(EXCLUDED.department_code, public.device_tokens.department_code),
        last_updated = NOW()
    RETURNING id INTO v_token_id;

    RETURN v_token_id;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;
