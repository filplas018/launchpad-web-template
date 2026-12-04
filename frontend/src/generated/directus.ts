// Vygenerováno `npm run types:cms` (directus-sdk-typegen) – neupravujte ručně.

export interface Article {
	/** @primaryKey */
	id: number;
	status?: 'draft' | 'published' | 'archived';
	/** @description Datum zobrazené u článku (řazení výpisu) */
	published_at?: string | null;
	/** @required */
	title: string;
	/** @description Adresa článku: /blog/<slug> @required */
	slug: string;
	/** @description Krátký úvod – výpis článků a meta description */
	perex?: string | null;
	cover?: DirectusFile | string | null;
	content?: string | null;
	date_created?: string | null;
	date_updated?: string | null;
}

export interface BlockArticle {
	/** @primaryKey */
	id: number;
	/** @description Malý barevný text nad nadpisem */
	eyebrow?: string | null;
	title?: string | null;
	/** @description Prázdné = všechny */
	limit?: number | null;
	empty_text?: string | null;
}

export interface BlockContact {
	/** @primaryKey */
	id: number;
	/** @description Malý barevný text nad nadpisem */
	eyebrow?: string | null;
	title?: string | null;
	text?: string | null;
	background?: 'white' | 'surface' | 'dark' | null;
	contacts?: BlockContactsItem[] | string[];
}

export interface BlockContactsItem {
	/** @primaryKey */
	id: number;
	sort?: number | null;
	block_contacts_id?: BlockContact | string | null;
	/** @required */
	name: string;
	/** @description Např. Obchodní zástupce */
	position?: string | null;
	phone?: string | null;
	email?: string | null;
	/** @description Nejlépe čtvercová; ořízne se do kruhu */
	photo?: DirectusFile | string | null;
	/** @description Ukáže se, když osoba nemá fotku @required */
	silhouette: 'male' | 'female';
}

export interface BlockCta {
	/** @primaryKey */
	id: number;
	title?: string | null;
	text?: string | null;
	button_label?: string | null;
	/** @description Např. /kontakt, /kontakt#formular nebo https://… */
	button_url?: string | null;
}

export interface BlockFaq {
	/** @primaryKey */
	id: number;
	/** @description Malý barevný text nad nadpisem */
	eyebrow?: string | null;
	title?: string | null;
	items?: Array<{ question: string; answer: string }> | null;
}

export interface BlockFeatureBand {
	/** @primaryKey */
	id: number;
	/** @description Malý barevný text nad nadpisem */
	eyebrow?: string | null;
	title?: string | null;
	text?: string | null;
	image?: DirectusFile | string | null;
	points?: Array<{ text: string }> | null;
}

export interface BlockForm {
	/** @primaryKey */
	id: number;
	/** @description Na e-mail provozovny chodí zprávy z formuláře, vedle formuláře jsou její kontakty. Prázdné = záložní adresa z nastavení serveru (CONTACT_EMAIL_TO). */
	location?: Location | string | null;
	/** @description Tlačítka na formulář vedou na <adresa stránky>#<kotva> */
	anchor?: string | null;
	/** @description Malý barevný text nad nadpisem */
	eyebrow?: string | null;
	title?: string | null;
	text?: string | null;
}

export interface BlockHero {
	/** @primaryKey */
	id: number;
	/** @required */
	title: string;
	text?: string | null;
	/** @description Ideálně na šířku, alespoň 1920 px. Bez fotky = tmavý pruh. */
	image?: DirectusFile | string | null;
	size?: 'full' | 'page' | 'compact' | null;
	buttons?: Array<{ label: string; url: string; variant: 'primary' | 'outline' }> | null;
}

export interface BlockImageText {
	/** @primaryKey */
	id: number;
	/** @description Malý barevný text nad nadpisem */
	eyebrow?: string | null;
	title?: string | null;
	text?: string | null;
	image?: DirectusFile | string | null;
	image_position?: 'left' | 'right' | null;
	background?: 'white' | 'surface' | 'dark' | null;
	button_label?: string | null;
	/** @description Např. /kontakt, /kontakt#formular nebo https://… */
	button_url?: string | null;
}

export interface BlockLocation {
	/** @primaryKey */
	id: number;
	/** @description Malý barevný text nad nadpisem */
	eyebrow?: string | null;
	title?: string | null;
}

export interface BlockService {
	/** @primaryKey */
	id: number;
	/** @description Malý barevný text nad nadpisem */
	eyebrow?: string | null;
	title?: string | null;
	text?: string | null;
	background?: 'white' | 'surface' | 'dark' | null;
}

export interface BlockStat {
	/** @primaryKey */
	id: number;
	/** @description Malý barevný text nad nadpisem */
	eyebrow?: string | null;
	title?: string | null;
	text?: string | null;
	button_label?: string | null;
	/** @description Např. /kontakt, /kontakt#formular nebo https://… */
	button_url?: string | null;
	stats?: Array<{ value: string; label: string }> | null;
}

export interface BlockStep {
	/** @primaryKey */
	id: number;
	/** @description Malý barevný text nad nadpisem */
	eyebrow?: string | null;
	title?: string | null;
	text?: string | null;
	steps?: Array<{ title: string; text: string }> | null;
}

export interface BlockText {
	/** @primaryKey */
	id: number;
	/** @description Malý barevný text nad nadpisem */
	eyebrow?: string | null;
	title?: string | null;
	text?: string | null;
	layout?: 'stacked' | 'split' | null;
	background?: 'white' | 'surface' | 'dark' | null;
	button_label?: string | null;
	/** @description Např. /kontakt, /kontakt#formular nebo https://… */
	button_url?: string | null;
	/** @description Nepovinné – adresa, kontakty a otevírací doba */
	location?: Location | string | null;
}

export interface BlockTile {
	/** @primaryKey */
	id: number;
	/** @description Malý barevný text nad nadpisem */
	eyebrow?: string | null;
	title?: string | null;
	text?: string | null;
	/** @required */
	variant: 'overlay' | 'cards';
	background?: 'white' | 'surface' | 'dark' | null;
	tiles?: BlockTilesItem[] | string[];
}

export interface BlockTilesItem {
	/** @primaryKey */
	id: number;
	sort?: number | null;
	block_tiles_id?: BlockTile | string | null;
	/** @required */
	title: string;
	text?: string | null;
	image?: DirectusFile | string | null;
}

export interface DirectusAccess {
	/** @primaryKey */
	id: string;
	role?: DirectusRole | string | null;
	user?: DirectusUser | string | null;
	policy?: DirectusPolicy | string;
	sort?: number | null;
}

export interface DirectusActivity {
	/** @primaryKey */
	id: number;
	item?: string;
	action?: string;
	collection?: string;
	timestamp?: string;
	user?: DirectusUser | string | null;
	user_agent?: string | null;
	origin?: string | null;
	ip?: string | null;
	revisions?: DirectusRevision[] | string[];
}

export interface DirectusCollection {
	/** @primaryKey */
	collection: string;
	note?: string | null;
	icon?: string | null;
	color?: string | null;
	display_template?: string | null;
	hidden?: boolean;
	singleton?: boolean;
	translations?: Array<{ language: string; translation: string; singular: string; plural: string }> | null;
	preview_url?: string | null;
	versioning?: boolean;
	archive_field?: string | null;
	archive_app_filter?: boolean;
	archive_value?: string | null;
	unarchive_value?: string | null;
	sort_field?: string | null;
	accountability?: 'all' | 'activity' | null | null;
	item_duplication_fields?: 'json' | null;
	sort?: number | null;
	group?: DirectusCollection | string | null;
	collapse?: string;
}

export interface DirectusComment {
	/** @primaryKey */
	id: string;
	collection?: DirectusCollection | string;
	item?: string;
	comment?: string;
	date_created?: string | null;
	date_updated?: string | null;
	user_created?: DirectusUser | string | null;
	user_updated?: DirectusUser | string | null;
}

export interface DirectusDashboard {
	/** @primaryKey */
	id: string;
	name?: string;
	icon?: string;
	panels?: DirectusPanel[] | string[];
	date_created?: string | null;
	user_created?: DirectusUser | string | null;
	note?: string | null;
	color?: string | null;
}

export interface DirectusDeploymentProject {
	/** @primaryKey */
	id: string;
	deployment?: DirectusDeployment | string;
	external_id?: string;
	name?: string;
	url?: string | null;
	framework?: string | null;
	deployable?: boolean;
	runs?: DirectusDeploymentRun[] | string[];
	date_created?: string | null;
	user_created?: DirectusUser | string | null;
}

export interface DirectusDeploymentRun {
	/** @primaryKey */
	id: string;
	project?: DirectusDeploymentProject | string;
	external_id?: string;
	target?: string;
	status?: string | null;
	url?: string | null;
	started_at?: string | null;
	completed_at?: string | null;
	date_created?: string | null;
	user_created?: DirectusUser | string | null;
}

export interface DirectusDeployment {
	/** @primaryKey */
	id: string;
	provider?: string;
	credentials?: string | null;
	options?: 'json' | null;
	projects?: DirectusDeploymentProject[] | string[];
	webhook_ids?: 'json' | null;
	last_synced_at?: string | null;
	date_created?: string | null;
	user_created?: DirectusUser | string | null;
	webhook_secret?: string | null;
}

export interface DirectusExtension {
	/** @primaryKey */
	id: string;
	folder?: string;
	source?: string;
	bundle?: string | null;
	enabled?: boolean;
}

export interface DirectusField {
	/** @primaryKey */
	id: number;
	collection?: DirectusCollection | string;
	field?: string;
	special?: string[] | null;
	interface?: string | null;
	options?: 'json' | null;
	display?: string | null;
	display_options?: 'json' | null;
	readonly?: boolean;
	hidden?: boolean;
	required?: boolean | null;
	searchable?: boolean;
	sort?: number | null;
	width?: string | null;
	group?: DirectusField | string | null;
	translations?: 'json' | null;
	note?: string | null;
	conditions?: 'json' | null;
	validation?: 'json' | null;
	validation_message?: string | null;
}

export interface DirectusFile {
	/** @primaryKey */
	id: string;
	title?: string | null;
	description?: string | null;
	tags?: string[] | null;
	location?: string | null;
	storage?: string;
	focal_point_x?: number | null;
	focal_point_y?: number | null;
	filename_disk?: string | null;
	filename_download?: string;
	metadata?: 'json' | null;
	type?: string | null;
	filesize?: number | null;
	created_on?: string;
	modified_by?: DirectusUser | string | null;
	modified_on?: string;
	embed?: string | null;
	uploaded_by?: DirectusUser | string | null;
	uploaded_on?: string | null;
	folder?: DirectusFolder | string | null;
	width?: number | null;
	height?: number | null;
	charset?: string | null;
	duration?: number | null;
	tus_id?: string | null;
	tus_data?: 'json' | null;
}

export interface DirectusFlow {
	/** @primaryKey */
	id: string;
	name?: string;
	icon?: string | null;
	color?: string | null;
	description?: string | null;
	status?: string;
	trigger?: string | null;
	accountability?: string | null;
	options?: 'json' | null;
	operation?: DirectusOperation | string | null;
	operations?: DirectusOperation[] | string[];
	date_created?: string | null;
	user_created?: DirectusUser | string | null;
}

export interface DirectusFolder {
	/** @primaryKey */
	id: string;
	parent?: DirectusFolder | string | null;
	name?: string;
}

export interface DirectusMigration {
	/** @primaryKey */
	version: string;
	name?: string;
	timestamp?: string | null;
}

export interface DirectusNotification {
	/** @primaryKey */
	id: number;
	timestamp?: string | null;
	status?: string | null;
	recipient?: DirectusUser | string;
	sender?: DirectusUser | string | null;
	subject?: string;
	message?: string | null;
	collection?: string | null;
	item?: string | null;
}

export interface DirectusOperation {
	/** @primaryKey */
	id: string;
	name?: string | null;
	key?: string;
	type?: string;
	position_x?: number;
	position_y?: number;
	options?: 'json' | null;
	resolve?: DirectusOperation | string | null;
	reject?: DirectusOperation | string | null;
	flow?: DirectusFlow | string;
	date_created?: string | null;
	user_created?: DirectusUser | string | null;
}

export interface DirectusPanel {
	/** @primaryKey */
	id: string;
	name?: string | null;
	icon?: string | null;
	color?: string | null;
	note?: string | null;
	type?: string;
	show_header?: boolean;
	position_x?: number;
	position_y?: number;
	width?: number;
	height?: number;
	options?: 'json' | null;
	date_created?: string | null;
	user_created?: DirectusUser | string | null;
	dashboard?: DirectusDashboard | string;
}

export interface DirectusPermission {
	permissions?: 'json' | null;
	presets?: 'json' | null;
	policy?: DirectusPolicy | string;
	collection?: string;
	/** @primaryKey */
	id: number;
	fields?: string[] | null;
	action?: string;
	validation?: 'json' | null;
}

export interface DirectusPolicy {
	/** @primaryKey */
	id: string;
	/** @required */
	name: string;
	icon?: string;
	description?: string | null;
	permissions?: DirectusPermission[] | string[];
	app_access?: boolean;
	admin_access?: boolean;
	ip_access?: string[] | null;
	enforce_tfa?: boolean;
	users?: DirectusAccess[] | string[];
	roles?: DirectusAccess[] | string[];
}

export interface DirectusPreset {
	filter?: 'json' | null;
	layout_query?: 'json' | null;
	layout_options?: 'json' | null;
	role?: DirectusRole | string | null;
	user?: DirectusUser | string | null;
	/** @primaryKey */
	id: number;
	bookmark?: string | null;
	icon?: string | null;
	color?: string | null;
	search?: string | null;
	collection?: string | null;
	layout?: string | null;
	refresh_interval?: number | null;
}

export interface DirectusRelation {
	/** @primaryKey */
	id: number;
	many_collection?: string;
	many_field?: string;
	one_collection?: string | null;
	one_field?: string | null;
	one_collection_field?: string | null;
	one_allowed_collections?: string[] | null;
	junction_field?: string | null;
	sort_field?: string | null;
	one_deselect_action?: string;
}

export interface DirectusRevision {
	/** @primaryKey */
	id: number;
	activity?: DirectusActivity | string;
	collection?: string;
	item?: string;
	data?: 'json' | null;
	delta?: 'json' | null;
	parent?: DirectusRevision | string | null;
	version?: DirectusVersion | string | null;
}

export interface DirectusRole {
	/** @primaryKey */
	id: string;
	/** @required */
	name: string;
	icon?: string;
	description?: string | null;
	parent?: DirectusRole | string | null;
	children?: DirectusRole[] | string[];
	policies?: DirectusAccess[] | string[];
	users?: DirectusUser[] | string[];
}

export interface DirectusSession {
	/** @primaryKey */
	token: string;
	user?: DirectusUser | string | null;
	expires?: string;
	ip?: string | null;
	user_agent?: string | null;
	origin?: string | null;
	share?: DirectusShare | string | null;
	next_token?: string | null;
}

export interface DirectusSettings {
	/** @primaryKey */
	id: number;
	project_name?: string;
	project_descriptor?: string | null;
	project_url?: string | null;
	default_language?: string;
	project_owner?: string | null;
	project_usage?: string | null;
	org_name?: string | null;
	product_updates?: boolean | null;
	project_status?: string | null;
	module_bar?: 'json' | null;
	visual_editor_urls?: Array<{ url: string }> | null;
	auth_password_policy?: null | `/^.{8,}$/` | `/(?=^.{8,}$)(?=.*\\d)(?=.*[a-z])(?=.*[A-Z])(?=.*[!@#$%^&*()_+}{';'?>.<,])(?!.*\\s).*$/` | null;
	auth_login_attempts?: number | null;
	public_registration?: boolean;
	public_registration_role?: DirectusRole | string | null;
	public_registration_verify_email?: boolean;
	public_registration_email_filter?: 'json' | null;
	storage_asset_transform?: 'all' | 'none' | 'presets' | null;
	storage_default_folder?: DirectusFolder | string | null;
	storage_asset_presets?: Array<{ key: string; fit: 'contain' | 'cover' | 'inside' | 'outside'; width: number; height: number; quality: number; withoutEnlargement: boolean; format: 'auto' | 'jpeg' | 'png' | 'webp' | 'tiff' | 'avif'; transforms: 'json' }> | null;
	report_feature_url?: string | null;
	report_bug_url?: string | null;
	report_error_url?: string | null;
	collaborative_editing_enabled?: boolean;
	mapbox_key?: string | null;
	basemaps?: Array<{ name: string; type: 'raster' | 'tile' | 'style'; url: string; tileSize: number; attribution: string }> | null;
	custom_aspect_ratios?: Array<{ text: string; value: number }> | null;
	project_id?: string | null;
	project_color?: string;
	project_logo?: DirectusFile | string | null;
	public_foreground?: DirectusFile | string | null;
	public_background?: DirectusFile | string | null;
	public_favicon?: DirectusFile | string | null;
	public_note?: string | null;
	default_appearance?: 'auto' | 'light' | 'dark';
	default_theme_light?: string | null;
	theme_light_overrides?: 'json' | null;
	default_theme_dark?: string | null;
	theme_dark_overrides?: 'json' | null;
	custom_css?: string | null;
	ai_openai_api_key?: string | null;
	ai_openai_allowed_models?: Array<`gpt-4o-mini` | `gpt-4.1-nano` | `gpt-4.1-mini` | `gpt-4.1` | `gpt-5-nano` | `gpt-5-mini` | `gpt-5` | `gpt-5.2` | `gpt-5.2-chat-latest` | `gpt-5.2-pro` | `gpt-5.4` | `gpt-5.4-pro`> | null;
	ai_anthropic_api_key?: string | null;
	ai_anthropic_allowed_models?: Array<`claude-haiku-4-5` | `claude-sonnet-4-5` | `claude-opus-4-5` | `claude-sonnet-4-6` | `claude-opus-4-6`> | null;
	ai_google_api_key?: string | null;
	ai_google_allowed_models?: Array<`gemini-3-pro-preview` | `gemini-3-flash-preview` | `gemini-2.5-pro` | `gemini-2.5-flash` | `gemini-3.1-pro-preview` | `gemini-3.1-flash-lite-preview` | `gemini-2.5-flash-lite`> | null;
	ai_system_prompt?: string | null;
	ai_openai_compatible_name?: string | null;
	ai_openai_compatible_base_url?: string | null;
	ai_openai_compatible_api_key?: string | null;
	ai_openai_compatible_headers?: Array<{ header: string; value: string }> | null;
	ai_openai_compatible_models?: Array<{ id: string; name: string; context: number; output: number; attachment: boolean; reasoning: boolean; providerOptions: Record<string, any> }> | null;
	mcp_enabled?: boolean;
	mcp_allow_deletes?: boolean;
	mcp_prompts_collection?: string | null;
	mcp_system_prompt_enabled?: boolean;
	mcp_system_prompt?: string | null;
}

export interface DirectusShare {
	/** @primaryKey */
	id: string;
	name?: string | null;
	collection?: DirectusCollection | string;
	item?: string;
	role?: DirectusRole | string | null;
	password?: string | null;
	date_start?: string | null;
	date_end?: string | null;
	max_uses?: number | null;
	times_used?: number | null;
	date_created?: string | null;
	user_created?: DirectusUser | string | null;
}

export interface DirectusSyncIdMap {
	created_at?: string | null;
	/** @primaryKey */
	id: number;
	local_id?: string;
	sync_id?: string;
	table?: string;
}

export interface DirectusTranslation {
	/** @primaryKey */
	id: string;
	/** @required */
	key: string;
	/** @required */
	language: string;
	/** @required */
	value: string;
}

export interface DirectusUser {
	first_name?: string | null;
	last_name?: string | null;
	email?: string | null;
	password?: string | null;
	avatar?: DirectusFile | string | null;
	location?: string | null;
	title?: string | null;
	description?: string | null;
	tags?: string[] | null;
	language?: string | null;
	text_direction?: 'auto' | 'ltr' | 'rtl';
	tfa_secret?: string | null;
	email_notifications?: boolean | null;
	appearance?: null | 'auto' | 'light' | 'dark' | null;
	theme_light?: string | null;
	theme_light_overrides?: 'json' | null;
	theme_dark?: string | null;
	theme_dark_overrides?: 'json' | null;
	status?: 'draft' | 'invited' | 'unverified' | 'active' | 'suspended' | 'archived';
	role?: DirectusRole | string | null;
	policies?: DirectusAccess[] | string[];
	token?: string | null;
	/** @primaryKey */
	id: string;
	last_page?: string | null;
	last_access?: string | null;
	provider?: string;
	external_identifier?: string | null;
	auth_data?: 'json' | null;
}

export interface DirectusVersion {
	/** @primaryKey */
	id: string;
	key?: string;
	name?: string | null;
	collection?: DirectusCollection | string;
	item?: string;
	hash?: string | null;
	date_created?: string | null;
	date_updated?: string | null;
	user_created?: DirectusUser | string | null;
	user_updated?: DirectusUser | string | null;
	delta?: 'json' | null;
}

export interface Location {
	/** @primaryKey */
	id: number;
	sort?: number | null;
	/** @required */
	name: string;
	street?: string | null;
	city?: string | null;
	/** @description Např. odkaz z mapy.cz */
	map_url?: string | null;
	phone?: string | null;
	/** @description Sem chodí zprávy z formulářů, které mají tuto provozovnu vybranou */
	email?: string | null;
	opening_hours?: Array<{ days: string; hours: string }> | null;
	/** @description Např. „Mimo otevírací dobu po telefonické domluvě“ */
	note?: string | null;
	cta_title?: string | null;
	cta_label?: string | null;
	cta_text?: string | null;
	/** @description Např. /kontakt#formular */
	cta_url?: string | null;
}

export interface MenuItem {
	/** @primaryKey */
	id: number;
	sort?: number | null;
	/** @required */
	menu: 'header' | 'footer';
	visible?: boolean;
	/** @required */
	label: string;
	page?: Page | string | null;
	/** @description Když není vybraná stránka – např. /blog, /sluzby/realizace, https://… */
	url?: string | null;
}

export interface Page {
	/** @primaryKey */
	id: number;
	status?: 'draft' | 'published' | 'archived';
	sort?: number | null;
	/** @description V titulku stránky a v tmavém pruhu nahoře @required */
	title: string;
	/** @description „/“ = úvodní stránka, jinak např. /sluzby nebo /o-nas/tym. Adresy /sluzby/<služba> a /blog/<článek> jsou vyhrazené. @required */
	permalink: string;
	/** @description Stránka se skládá z bloků shora dolů. Pořadí změníte přetažením. Když stránka nezačíná blokem „Úvodní fotka s nadpisem“, nahoře se zobrazí tmavý pruh s názvem stránky. */
	blocks?: PagesBlock[] | string[];
	/** @description Prázdné = název stránky */
	seo_title?: string | null;
	seo_description?: string | null;
	/** @description Prázdné = výchozí z Nastavení webu */
	seo_image?: DirectusFile | string | null;
}

export interface PagesBlock {
	/** @primaryKey */
	id: number;
	pages_id?: Page | string | null;
	item?: BlockHero | BlockText | BlockStat | BlockService | BlockTile | BlockImageText | BlockFeatureBand | BlockStep | BlockFaq | BlockLocation | BlockContact | BlockForm | BlockCta | BlockArticle | string | null;
	collection?: string | null;
	sort?: number | null;
}

export interface PromoBanner {
	/** @primaryKey */
	id: number;
	/** @description Na webu je jen Publikováno – a zároveň v termínu Od/Do */
	status?: 'draft' | 'published' | 'archived';
	sort?: number | null;
	/** @description U vzhledu Jen obrázek se nezobrazí – popisuje obrázek pro nevidomé @required */
	title: string;
	text?: string | null;
	image?: DirectusFile | string | null;
	button_label?: string | null;
	/** @description Např. /kontakt, /kontakt#formular nebo https://… */
	button_url?: string | null;
	/** @description Jen obrázek: celý banner je nahraná grafika, klik na ni vede na Odkaz tlačítka @required */
	layout: 'stacked' | 'split' | 'image';
	/** @required */
	theme: 'light' | 'dark' | 'brand';
	/** @description Prázdné = hned po zveřejnění */
	date_start?: string | null;
	/** @description Prázdné = dokud banner nevypnete */
	date_end?: string | null;
	/** @description Kolik sekund po otevření stránky se banner ukáže @required */
	delay: number;
	/** @description Návštěvníkovi, který banner zavřel, se znovu ukáže až po tolika dnech @required */
	dismiss_days: number;
}

export interface Service {
	/** @primaryKey */
	id: number;
	status?: 'draft' | 'published' | 'archived';
	sort?: number | null;
	/** @required */
	title: string;
	/** @description Např. konzultace → /sluzby/konzultace @required */
	slug: string;
	icon?: 'lightbulb' | 'briefcase' | `messages-square` | `pen-tool` | 'code' | 'wrench' | 'settings' | 'headset' | `trending-up` | 'users' | `shield-check` | 'rocket' | 'megaphone' | `calendar-check` | 'house' | `building-2` | 'truck' | 'handshake' | `graduation-cap` | 'sparkles' | null;
	/** @description Text na kartě služby (2–3 věty) @required */
	summary: string;
	image?: DirectusFile | string | null;
	intro?: string | null;
	content?: string | null;
	highlights?: Array<{ text: string }> | null;
	seo_description?: string | null;
}

export interface SiteSettings {
	/** @primaryKey */
	id: number;
	/** @description Za titulkem každé stránky a v patičce @required */
	site_name: string;
	/** @description Krátce, čím se firma zabývá */
	tagline?: string | null;
	logo?: DirectusFile | string | null;
	/** @description Světlá varianta loga (hlavička nad fotkou, patička) */
	logo_inverted?: DirectusFile | string | null;
	/** @description Použije se, když stránka nemá vlastní popis */
	seo_description?: string | null;
	/** @description 1200 × 630 px */
	og_image?: DirectusFile | string | null;
	header_cta_label?: string | null;
	/** @description Např. /kontakt#formular */
	header_cta_url?: string | null;
	footer_text?: string | null;
	/** @description Firma, sídlo, IČ, zápis v obchodním rejstříku (§ 435 občanského zákoníku) */
	legal_text?: string | null;
	/** @description Odkaz pod formuláři a v cookie liště */
	privacy_page?: Page | string | null;
	service_cta_label?: string | null;
	service_highlights_title?: string | null;
	service_other_eyebrow?: string | null;
	service_other_title?: string | null;
	service_form_eyebrow?: string | null;
	service_form_title?: string | null;
	service_form_text?: string | null;
	/** @description Na e-mail provozovny chodí zprávy z formuláře na stránce služby. Prázdné = záložní adresa z nastavení serveru (CONTACT_EMAIL_TO). */
	service_form_location?: Location | string | null;
}

export interface Schema {
	articles: Article[];
	block_articles: BlockArticle[];
	block_contacts: BlockContact[];
	block_contacts_items: BlockContactsItem[];
	block_cta: BlockCta[];
	block_faq: BlockFaq[];
	block_feature_band: BlockFeatureBand[];
	block_form: BlockForm[];
	block_hero: BlockHero[];
	block_image_text: BlockImageText[];
	block_locations: BlockLocation[];
	block_services: BlockService[];
	block_stats: BlockStat[];
	block_steps: BlockStep[];
	block_text: BlockText[];
	block_tiles: BlockTile[];
	block_tiles_items: BlockTilesItem[];
	directus_access: DirectusAccess[];
	directus_activity: DirectusActivity[];
	directus_collections: DirectusCollection[];
	directus_comments: DirectusComment[];
	directus_dashboards: DirectusDashboard[];
	directus_deployment_projects: DirectusDeploymentProject[];
	directus_deployment_runs: DirectusDeploymentRun[];
	directus_deployments: DirectusDeployment[];
	directus_extensions: DirectusExtension[];
	directus_fields: DirectusField[];
	directus_files: DirectusFile[];
	directus_flows: DirectusFlow[];
	directus_folders: DirectusFolder[];
	directus_migrations: DirectusMigration[];
	directus_notifications: DirectusNotification[];
	directus_operations: DirectusOperation[];
	directus_panels: DirectusPanel[];
	directus_permissions: DirectusPermission[];
	directus_policies: DirectusPolicy[];
	directus_presets: DirectusPreset[];
	directus_relations: DirectusRelation[];
	directus_revisions: DirectusRevision[];
	directus_roles: DirectusRole[];
	directus_sessions: DirectusSession[];
	directus_settings: DirectusSettings;
	directus_shares: DirectusShare[];
	directus_sync_id_map: DirectusSyncIdMap[];
	directus_translations: DirectusTranslation[];
	directus_users: DirectusUser[];
	directus_versions: DirectusVersion[];
	locations: Location[];
	menu_items: MenuItem[];
	pages: Page[];
	pages_blocks: PagesBlock[];
	promo_banners: PromoBanner[];
	services: Service[];
	site_settings: SiteSettings;
}

export enum CollectionNames {
	articles = 'articles',
	block_articles = 'block_articles',
	block_contacts = 'block_contacts',
	block_contacts_items = 'block_contacts_items',
	block_cta = 'block_cta',
	block_faq = 'block_faq',
	block_feature_band = 'block_feature_band',
	block_form = 'block_form',
	block_hero = 'block_hero',
	block_image_text = 'block_image_text',
	block_locations = 'block_locations',
	block_services = 'block_services',
	block_stats = 'block_stats',
	block_steps = 'block_steps',
	block_text = 'block_text',
	block_tiles = 'block_tiles',
	block_tiles_items = 'block_tiles_items',
	directus_access = 'directus_access',
	directus_activity = 'directus_activity',
	directus_collections = 'directus_collections',
	directus_comments = 'directus_comments',
	directus_dashboards = 'directus_dashboards',
	directus_deployment_projects = 'directus_deployment_projects',
	directus_deployment_runs = 'directus_deployment_runs',
	directus_deployments = 'directus_deployments',
	directus_extensions = 'directus_extensions',
	directus_fields = 'directus_fields',
	directus_files = 'directus_files',
	directus_flows = 'directus_flows',
	directus_folders = 'directus_folders',
	directus_migrations = 'directus_migrations',
	directus_notifications = 'directus_notifications',
	directus_operations = 'directus_operations',
	directus_panels = 'directus_panels',
	directus_permissions = 'directus_permissions',
	directus_policies = 'directus_policies',
	directus_presets = 'directus_presets',
	directus_relations = 'directus_relations',
	directus_revisions = 'directus_revisions',
	directus_roles = 'directus_roles',
	directus_sessions = 'directus_sessions',
	directus_settings = 'directus_settings',
	directus_shares = 'directus_shares',
	directus_sync_id_map = 'directus_sync_id_map',
	directus_translations = 'directus_translations',
	directus_users = 'directus_users',
	directus_versions = 'directus_versions',
	locations = 'locations',
	menu_items = 'menu_items',
	pages = 'pages',
	pages_blocks = 'pages_blocks',
	promo_banners = 'promo_banners',
	services = 'services',
	site_settings = 'site_settings'
}
