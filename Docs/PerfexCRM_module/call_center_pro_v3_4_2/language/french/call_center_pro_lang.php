<?php
defined('BASEPATH') or exit('No direct script access allowed');

// ── Menu & Navigation ────────────────────────────────────────────────────────
$lang['ccp_menu_title']           = 'Astra VoIP';
$lang['ccp_pipeline']             = 'Pipeline Call Center';
$lang['ccp_settings_tab']         = 'Astra VoIP';
$lang['ccp_settings_title']       = 'Paramètres';
$lang['ccp_back_to_pipeline']     = 'Retour au Pipeline';
$lang['ccp_agent_view_title']     = 'Vue Agent d\'Appels';

// ── Lead Management ──────────────────────────────────────────────────────────
$lang['ccp_lead']                 = 'Prospect';
$lang['ccp_add_lead']             = 'Ajouter un Prospect';
$lang['ccp_edit_lead']            = 'Modifier le Prospect';
$lang['ccp_lead_detail']          = 'Détails du Prospect';
$lang['ccp_add_failed']           = 'Échec de l\'ajout du prospect.';
$lang['ccp_first_name']           = 'Prénom';
$lang['ccp_last_name']            = 'Nom';
$lang['ccp_phone']                = 'Téléphone';
$lang['ccp_email']                = 'Email';
$lang['ccp_city']                 = 'Ville';
$lang['ccp_source']               = 'Source';
$lang['ccp_assigned_agent']       = 'Agent Assigné';
$lang['ccp_comment']              = 'Commentaire';
$lang['ccp_next_call_date']       = 'Date du Prochain Appel';
$lang['ccp_pipeline_stage']       = 'Étape du Pipeline';
$lang['ccp_module_disabled']      = 'Le module Astra VoIP est désactivé.';

// ── Pipeline / Kanban ────────────────────────────────────────────────────────
$lang['ccp_summary']              = 'Résumé du Pipeline';
$lang['ccp_no_leads_in_stage']    = 'Aucun prospect dans cette étape';

// ── Call Logging ─────────────────────────────────────────────────────────────
$lang['ccp_call_history']         = 'Historique des Appels';
$lang['ccp_log_a_call']           = 'Enregistrer un Appel';
$lang['ccp_call_date']            = 'Date de l\'Appel';
$lang['ccp_call_result']          = 'Résultat de l\'Appel';
$lang['ccp_agent_note']           = 'Note';
$lang['ccp_call_logged']          = 'Appel enregistré avec succès.';
$lang['ccp_no_calls_yet']         = 'Aucun historique d\'appels.';

// ── Call Results ─────────────────────────────────────────────────────────────
$lang['ccp_result_no_answer']         = 'Pas de Réponse';
$lang['ccp_result_callback']          = 'Rappel';
$lang['ccp_result_contacted']         = 'Contacté';
$lang['ccp_result_interested']        = 'Intéressé';
$lang['ccp_result_appointment']       = 'RDV Planifié';
$lang['ccp_result_not_interested']    = 'Non Intéressé';
$lang['ccp_result_confirmed']         = 'Confirmé';
$lang['ccp_result_completed']         = 'Terminé';
$lang['ccp_result_closed']            = 'Fermé';

// ── Agent View ───────────────────────────────────────────────────────────────
$lang['ccp_my_leads']             = 'Mes Prospects';
$lang['ccp_lead_details']         = 'Détails du Prospect';
$lang['ccp_select_lead']          = 'Sélectionnez un prospect dans la liste pour voir les détails';
$lang['ccp_select_lead_hint']     = 'Sélectionnez un prospect de la file pour commencer les appels';
$lang['ccp_quick_actions']        = 'Actions Rapides';
$lang['ccp_next_lead']            = 'Prospect Suivant';
$lang['ccp_call_btn']             = 'Appeler';
$lang['ccp_agent_note_placeholder'] = 'Note courte optionnelle...';
$lang['ccp_no_call_logs_found']   = 'Aucun journal d\'appel trouvé';

// ── Table Headers ────────────────────────────────────────────────────────────
$lang['ccp_th_result']            = 'Résultat';
$lang['ccp_th_note']              = 'Note';
$lang['ccp_th_agent']             = 'Agent';
$lang['ccp_th_date']              = 'Date';
$lang['ccp_th_direction']         = 'Direction';
$lang['ccp_th_phone_number']      = 'Numéro de Téléphone';
$lang['ccp_th_duration']          = 'Durée';
$lang['ccp_th_status']            = 'Statut';

// ── PBX Call History ─────────────────────────────────────────────────────────
$lang['ccp_pbx_call_history']     = 'Historique des Appels PBX';
$lang['ccp_direction_inbound']    = 'Entrant';
$lang['ccp_direction_outbound']   = 'Sortant';
$lang['ccp_no_pbx_history']       = 'Aucun historique d\'appels PBX trouvé.';

// ── AMI Settings ─────────────────────────────────────────────────────────────
$lang['ccp_ami_settings']         = 'Paramètres de Connexion AMI';
$lang['ccp_ami_settings_desc']    = 'Configurer la connexion Asterisk Manager Interface (AMI) pour le clic-à-appeler.';
$lang['ccp_ami_host']             = 'Hôte AMI';
$lang['ccp_ami_port']             = 'Port AMI';
$lang['ccp_ami_user']             = 'Nom d\'utilisateur AMI';
$lang['ccp_ami_pass']             = 'Mot de passe AMI';
$lang['ccp_test_connection']      = 'Tester la Connexion AMI';
$lang['ccp_testing']              = 'Test en cours...';
$lang['ccp_test_success']         = 'Connexion réussie !';
$lang['ccp_test_failed']          = 'Échec de la connexion.';
$lang['ccp_ami_not_configured']   = 'AMI non configuré. Veuillez définir l\'hôte, le nom d\'utilisateur et le mot de passe.';
$lang['ccp_ami_connection_failed'] = 'Impossible de se connecter au serveur AMI.';
$lang['ccp_ami_login_failed']     = 'Échec de la connexion AMI. Vérifiez les identifiants.';
$lang['ccp_originate_failed']     = 'Échec de l\'initiation de l\'appel.';

// ── CDR Settings ─────────────────────────────────────────────────────────────
$lang['ccp_cdr_settings']         = 'Paramètres de la Base CDR';
$lang['ccp_cdr_settings_desc']    = 'Configurer la base de données CDR externe (lecture seule) pour la synchronisation des journaux d\'appels.';
$lang['ccp_cdr_host']             = 'Hôte BD CDR';
$lang['ccp_cdr_name']             = 'Nom BD CDR';
$lang['ccp_cdr_user']             = 'Nom d\'utilisateur BD CDR';
$lang['ccp_cdr_pass']             = 'Mot de passe BD CDR';
$lang['ccp_sync_now']             = 'Synchroniser CDR Maintenant';
$lang['ccp_syncing']              = 'Synchronisation...';
$lang['ccp_sync_complete']        = 'Synchronisation CDR terminée.';
$lang['ccp_sync_complete_count']  = '%d enregistrements d\'appels synchronisés.';
$lang['ccp_sync_error']           = 'Échec de la synchronisation CDR.';
$lang['ccp_cdr_not_configured']   = 'La base de données CDR n\'est pas configurée.';
$lang['ccp_cdr_connection_failed'] = 'Impossible de se connecter à la base de données CDR.';
$lang['ccp_cdr_query_failed']     = 'Échec de la requête sur la table CDR.';

// ── Misc Settings ────────────────────────────────────────────────────────────
$lang['ccp_default_extension']    = 'Extension SIP par Défaut';
$lang['ccp_default_ext_help']     = 'Utilisé comme secours si l\'agent n\'a pas défini son extension (ex. 10101).';
$lang['ccp_enter_password']       = 'Entrer le mot de passe';
$lang['ccp_password_placeholder'] = 'Laisser vide pour conserver le mot de passe actuel.';
$lang['ccp_missing_params']       = 'L\'extension et le numéro de téléphone sont requis.';

// ── Paramètres d'Appels Sortants ─────────────────────────────────────────────
$lang['ccp_outbound_settings']        = 'Paramètres d\'Appels Sortants';
$lang['ccp_outbound_settings_desc']   = 'Configurer le formatage des numéros de téléphone avant l\'envoi au PBX pour les appels sortants.';
$lang['ccp_outbound_prefix']          = 'Préfixe d\'Accès Trunk';
$lang['ccp_outbound_prefix_help']     = 'Chiffre(s) de préfixe requis pour obtenir une ligne externe (ex. 0 ou 9). Laisser vide si aucun n\'est nécessaire.';
$lang['ccp_number_format']            = 'Format du Numéro';
$lang['ccp_number_format_help']       = 'Comment les numéros doivent être formatés avant la numérotation.';
$lang['ccp_nf_e164_no_plus']          = 'E.164 sans + (ex. 33763477033)';
$lang['ccp_nf_00_prefix']             = '00 + Indicatif Pays (ex. 0033763477033)';
$lang['ccp_nf_national']              = 'Format National (ex. 0763477033)';
$lang['ccp_nf_raw']                   = 'Brut — transmettre le numéro tel quel';
$lang['ccp_test_number']              = 'Tester le Format du Numéro';
$lang['ccp_test_number_input']        = 'Entrez un numéro à tester';
$lang['ccp_test_number_btn']          = 'Tester le Format';
$lang['ccp_test_number_result']       = 'Le PBX recevra';
$lang['ccp_national_prefix']          = 'Préfixe National';
$lang['ccp_national_prefix_help']     = 'Préfixe à ajouter en Format National (par défaut : 0). Utilisé uniquement avec le Format National.';
$lang['ccp_country_code']             = 'Indicatif Pays';
$lang['ccp_country_code_help']        = 'Indicatif pays à supprimer pour le Format National (ex. 33 pour la France). Requis pour le Format National.';

// ── Activity Log ─────────────────────────────────────────────────────────────
$lang['ccp_activity_lead_created']     = 'Prospect créé dans Astra VoIP.';
$lang['ccp_activity_stage_changed']    = 'Étape du pipeline changée à : %s';
$lang['ccp_activity_call_logged']      = 'Appel enregistré — Résultat : %s';

// ── Duplicate Validation ─────────────────────────────────────────────────
$lang['ccp_duplicate_phone']           = 'Un prospect avec ce numéro de téléphone existe déjà.';
$lang['ccp_duplicate_email']           = 'Un prospect avec cet email existe déjà.';
$lang['ccp_phone_exists']              = 'Ce numéro de téléphone est déjà utilisé par un autre prospect.';
$lang['ccp_email_exists']              = 'Cet email est déjà utilisé par un autre prospect.';

// ── Import ──────────────────────────────────────────────────────────────
$lang['ccp_import_leads']              = 'Importer des Prospects CCP';
$lang['ccp_fallback']                  = '(par défaut)';

// ── Softphone Widget ────────────────────────────────────────────────────
$lang['ccp_sp_connecting']       = 'Connexion';
$lang['ccp_sp_connecting_pbx']   = 'Connexion au PBX...';
$lang['ccp_sp_ringing']          = 'Sonnerie';
$lang['ccp_sp_pick_up_phone']    = 'Décrochez votre téléphone';
$lang['ccp_sp_in_call']          = 'En Appel';
$lang['ccp_sp_connected']        = 'Connecté';
$lang['ccp_sp_call_sent_pbx']    = 'Appel envoyé au PBX. Décrochez votre téléphone.';
$lang['ccp_sp_call_ended']       = 'Appel Terminé';
$lang['ccp_sp_call_failed']      = 'Appel Échoué';
$lang['ccp_sp_disconnect']       = 'Déconnecter';
$lang['ccp_sp_hangup']           = 'Raccrocher';
$lang['ccp_sp_close']            = 'Fermer';
$lang['ccp_sp_disposition']      = 'Disposition';
$lang['ccp_sp_duration_label']   = 'Durée';
$lang['ccp_sp_billsec']          = 'Temps de Conversation';
$lang['ccp_sp_call_logged_crm']  = 'Appel enregistré dans le CRM';
$lang['ccp_sp_fetching_cdr']     = 'Récupération de l\'enregistrement...';
$lang['ccp_sp_drag_to_move']     = 'Glisser pour déplacer';

// ── Channel & Staff Extensions ──────────────────────────────────────────
$lang['ccp_channel_extensions']      = 'Canal et Extensions du Personnel';
$lang['ccp_channel_type']            = 'Technologie de Canal';
$lang['ccp_channel_type_help']       = 'Sélectionnez le pilote de canal utilisé par votre PBX (SIP, PJSIP ou IAX2).';
$lang['ccp_staff_extensions']        = 'Extensions du Personnel';
$lang['ccp_staff_extensions_desc']   = 'Attribuer des extensions SIP/PJSIP aux membres du personnel. Chaque membre utilisera son extension assignée pour le clic-à-appeler.';
$lang['ccp_staff_member']            = 'Membre du Personnel';
$lang['ccp_extension']               = 'Extension';
$lang['ccp_actions']                 = 'Actions';
$lang['ccp_save']                    = 'Enregistrer';
$lang['ccp_select_staff']            = '— Sélectionner un Membre —';
$lang['ccp_add_extension']           = 'Ajouter une Extension';
$lang['ccp_ext_saved']               = 'Extension enregistrée.';
$lang['ccp_ext_removed']             = 'Extension supprimée.';
$lang['ccp_ext_required']            = 'L\'extension est requise.';
$lang['ccp_select_staff_member']     = 'Sélectionnez un membre du personnel.';
$lang['ccp_enter_extension']         = 'Entrez une extension.';
$lang['ccp_remove_ext_confirm']      = 'Supprimer cette extension ?';
$lang['ccp_ext_added_for']           = 'Extension ajoutée pour %s';
$lang['ccp_ext_error_saving']        = 'Erreur lors de l\'enregistrement.';
$lang['ccp_ext_error_adding']        = 'Erreur lors de l\'ajout.';
$lang['ccp_own_ext_only']            = 'Vous ne pouvez définir que votre propre extension.';

// ── Phase 1: Qualification ──────────────────────────────────────────────
$lang['ccp_qualification']             = 'Qualification';
$lang['ccp_project_type']              = 'Type de Projet';
$lang['ccp_project_type_required']     = 'Vous devez sélectionner un type de projet avant d\'enregistrer.';
$lang['ccp_housing_type']              = 'Type de Logement';
$lang['ccp_surface']                   = 'Surface (m²)';
$lang['ccp_category']                  = 'Catégorie';
$lang['ccp_callback_datetime']         = 'Date & Heure de Rappel';
$lang['ccp_select']                    = '— Sélectionner —';
$lang['ccp_select_agent']              = '— Sélectionner un Agent —';
$lang['ccp_agent_required']            = 'Vous devez assigner ce prospect à un agent avant d\'enregistrer.';
$lang['ccp_yes']                       = 'Oui';
$lang['ccp_no']                        = 'Non';

// ── Phase 1: Intervention Types ─────────────────────────────────────────
$lang['ccp_intervention_pre_visit']       = 'Pré-Visite';
$lang['ccp_intervention_energy_study']    = 'Étude Énergétique';
$lang['ccp_intervention_installation']    = 'Installation';
$lang['ccp_intervention_sav']             = 'SAV';
$lang['ccp_intervention_other']           = 'Autre';

// ── Phase 1: Project Types ──────────────────────────────────────────────
$lang['ccp_project_pac']                  = 'PAC';
$lang['ccp_project_renovation']           = 'Rénovation';
$lang['ccp_project_other']                = 'Autre';

// ── Phase 1: Housing Types ──────────────────────────────────────────────
$lang['ccp_housing_house']                = 'Maison';
$lang['ccp_housing_apartment']            = 'Appartement';

// ── Phase 1: Categories ─────────────────────────────────────────────────
$lang['ccp_category_btoc']                = 'BtoC';
$lang['ccp_category_btob']               = 'BtoB';

// ── Phase 1: Teams ──────────────────────────────────────────────────────
$lang['ccp_team_confirmateur']            = 'Confirmateur MPR';
$lang['ccp_team_commercial']              = 'Commercial';
$lang['ccp_team_technique']               = 'Technique';

// ── Phase 1: RDV / Rendez-vous ──────────────────────────────────────────
$lang['ccp_plan_rdv']                  = 'Planifier un RDV';
$lang['ccp_save_rdv']                  = 'Enregistrer le RDV';
$lang['ccp_rdv_date']                  = 'Date & Heure';
$lang['ccp_rdv_team']                  = 'Équipe';
$lang['ccp_rdv_intervention_type']     = 'Type d\'Intervention';
$lang['ccp_rdv_notes']                 = 'Notes';
$lang['ccp_rdv_info']                  = 'RDV Planifiés';
$lang['ccp_rdv_created']               = 'RDV planifié avec succès.';
$lang['ccp_rdv_create_failed']         = 'Échec de la planification du RDV.';
$lang['ccp_rdv_delete_failed']         = 'Échec de la suppression du RDV.';
$lang['ccp_rdv_fields_required']       = 'La date, l\'équipe et le type d\'intervention sont requis.';
$lang['ccp_no_rdv_yet']                = 'Aucun RDV planifié.';

// ── Phase 1: Activity Log ───────────────────────────────────────────────
$lang['ccp_activity_rdv_created']      = 'RDV planifié — Type : %s';
$lang['ccp_activity_rdv_deleted']      = 'RDV supprimé.';

// ── Controller Error Messages ───────────────────────────────────────────
$lang['ccp_error_unauthorized']        = 'Non autorisé';
$lang['ccp_error_invalid_result']      = 'Résultat d\'appel invalide';
$lang['ccp_error_log_failed']          = 'Échec de l\'enregistrement de l\'appel';
$lang['ccp_error_no_ext_provided']     = 'Aucune extension fournie';
$lang['ccp_error_no_dest_number']      = 'Aucun numéro de destination';
$lang['ccp_error_admin_only']          = 'Réservé aux administrateurs';
$lang['ccp_error_terminal_stage']      = 'Ce lead est dans une étape terminale et ne peut pas être modifié.';
$lang['ccp_rdv_stage_not_eligible']    = 'Le RDV ne peut pas être planifié à ce stade du pipeline';
$lang['ccp_lead_already_closed']       = 'Ce lead est déjà clôturé ou rejeté et ne peut pas être requalifié';
$lang['ccp_lead_not_found']            = 'Lead introuvable';
$lang['ccp_change_stage']              = 'Changer l\'Étape';
$lang['ccp_error_invalid_stage']       = 'Étape invalide pour ce type de service';

// ── Dashboard ───────────────────────────────────────────────────────────
$lang['ccp_dashboard']             = 'Tableau de bord';
$lang['ccp_total_calls']           = 'Appels Totaux';
$lang['ccp_total_contacts']        = 'Contacts';
$lang['ccp_total_interested']      = 'Intéressés';
$lang['ccp_total_rdv']             = 'RDV Pris';
$lang['ccp_conversion_rate']       = 'Taux de Conversion';
$lang['ccp_period_today']          = 'Aujourd\'hui';
$lang['ccp_period_week']           = 'Cette Semaine';
$lang['ccp_period_month']          = 'Ce Mois';
$lang['ccp_period_custom']         = 'Personnalisé';

$lang['ccp_from_date']             = 'Du';
$lang['ccp_to_date']               = 'Au';
$lang['ccp_filter_by_staff']       = 'Filtrer par Personnel';
$lang['ccp_all_staff']             = 'Tout le Personnel';

$lang['ccp_agent_name']            = 'Agent';
$lang['ccp_calls']                 = 'Appels';
$lang['ccp_contacts']              = 'Contacts';
$lang['ccp_interested']            = 'Intéressés';
$lang['ccp_rdv_booked']            = 'RDV Pris';
$lang['ccp_my_stats']              = 'Mes Statistiques';
$lang['ccp_agent_stats']           = 'Statistiques de Performance des Agents';
$lang['ccp_last_updated']          = 'Dernière mise à jour';
$lang['ccp_no_data']               = 'Aucune donnée disponible';

// ── Phase 3: Agent View Additions ───────────────────────────────────────
$lang['ccp_schedule_rdv']              = 'Planifier un RDV';
$lang['ccp_qualify_lead']              = 'Qualifier le Prospect';
$lang['ccp_rdv_history']               = 'Historique des RDV';
$lang['ccp_team']                      = 'Équipe';
$lang['ccp_intervention_type']         = 'Type d\'Intervention';
$lang['ccp_notes']                     = 'Notes';
$lang['ccp_error_saving']              = 'Erreur lors de l\'enregistrement.';
$lang['ccp_activity_lead_qualified']   = 'Prospect Qualifié.';

// ── Types de Service ────────────────────────────────────────────────────
$lang['ccp_service_type']              = 'Type de Service';
$lang['ccp_service_energy']            = 'Énergie';
$lang['ccp_service_insurance']         = 'Assurance';
$lang['ccp_service_inpi']              = 'INPI';
$lang['ccp_service_accounting']        = 'Comptabilité';

// ── Champs Qualification Assurance ──────────────────────────────────────
$lang['ccp_insurance_type']            = 'Type d\'Assurance';
$lang['ccp_insurance_health']          = 'Santé / Mutuelle';
$lang['ccp_insurance_life']            = 'Vie / Prévoyance';
$lang['ccp_insurance_auto']            = 'Auto';
$lang['ccp_insurance_home']            = 'Habitation';
$lang['ccp_insurance_professional']    = 'Professionnelle';
$lang['ccp_client_type']               = 'Type de Client';
$lang['ccp_client_individual']         = 'Particulier';
$lang['ccp_client_business']           = 'Entreprise';
$lang['ccp_age']                       = 'Âge';
$lang['ccp_profession']                = 'Profession';
$lang['ccp_current_insurance']         = 'Assurance Actuelle';
$lang['ccp_contract_expiry']           = 'Date d\'Expiration du Contrat';
$lang['ccp_interest_level']            = 'Niveau d\'Intérêt';
$lang['ccp_priority']                  = 'Priorité';
$lang['ccp_priority_low']              = 'Basse';
$lang['ccp_priority_medium']           = 'Moyenne';
$lang['ccp_priority_high']             = 'Haute';

// ── Résultats d'Appels Assurance ────────────────────────────────────────
$lang['ccp_result_rdv_booked']         = 'RDV Pris';

// ── Étapes Pipeline Assurance ───────────────────────────────────────────
$lang['ccp_stage_new_lead_ins']        = 'Nouveau Prospect (Assurance)';
$lang['ccp_stage_contacted_ins']       = 'Contacté (Assurance)';
$lang['ccp_stage_qualified_ins']       = 'Qualifié (Assurance)';
$lang['ccp_stage_interested_ins']      = 'Intéressé (Assurance)';
$lang['ccp_stage_rdv_scheduled_ins']   = 'RDV Planifié (Ass.)';
$lang['ccp_stage_documents_received']  = 'Documents Reçus';
$lang['ccp_stage_sent_to_partner']     = 'Envoyé au Partenaire';
$lang['ccp_stage_signed']              = 'Signé';
$lang['ccp_stage_rejected_ins']        = 'Rejeté (Assurance)';

// ── Équipes Assurance ───────────────────────────────────────────────────
$lang['ccp_team_insurance_partner']    = 'Partenaire Assurance';
$lang['ccp_team_internal_agent']       = 'Agent Interne';
$lang['ccp_team_broker']               = 'Courtier';
$lang['ccp_partner']                   = 'Partenaire';

// ── Types d'Intervention Assurance ──────────────────────────────────────
$lang['ccp_intervention_consultation']     = 'Consultation';
$lang['ccp_intervention_quote_review']     = 'Revue de Devis';
$lang['ccp_intervention_document_pickup']  = 'Récupération de Documents';
$lang['ccp_intervention_signing']          = 'Signature';

// ── Tableau de Bord : Contrats Signés ───────────────────────────────────
$lang['ccp_signed_deals']              = 'Contrats Signés';
$lang['ccp_all_insurance_types']       = 'Tous les Types d\'Assurance';

// ── Fonctionnalité : Système de Campagnes ───────────────────────────────
$lang['ccp_campaigns']                 = 'Campagnes';
$lang['ccp_campaign']                  = 'Campagne';
$lang['ccp_add_campaign']              = 'Ajouter une Campagne';
$lang['ccp_edit_campaign']             = 'Modifier la Campagne';
$lang['ccp_delete_campaign']           = 'Supprimer la Campagne';
$lang['ccp_campaign_name']             = 'Nom de la Campagne';
$lang['ccp_campaign_description']      = 'Description';
$lang['ccp_campaign_agents']           = 'Agents de la Campagne';
$lang['ccp_assign_agents']             = 'Assigner des Agents';
$lang['ccp_no_campaigns']              = 'Aucune campagne trouvée.';
$lang['ccp_campaign_created']          = 'Campagne créée avec succès.';
$lang['ccp_campaign_updated']          = 'Campagne mise à jour avec succès.';
$lang['ccp_campaign_deleted']          = 'Campagne supprimée avec succès.';
$lang['ccp_campaign_delete_confirm']   = 'Êtes-vous sûr de vouloir supprimer cette campagne ? Les prospects seront dissociés.';
$lang['ccp_filter_by_campaign']        = 'Filtrer par Campagne';
$lang['ccp_all_campaigns']             = 'Toutes les Campagnes';
$lang['ccp_select_campaign']           = '— Sélectionner une Campagne —';
$lang['ccp_campaign_name_required']    = 'Le nom de la campagne est requis.';

// ── Fonctionnalité : Panneau de Rappels ─────────────────────────────────
$lang['ccp_callbacks']                 = 'Rappels';
$lang['ccp_todays_callbacks']          = 'Rappels du Jour';
$lang['ccp_overdue_callbacks']         = 'Rappels en Retard';
$lang['ccp_no_callbacks']              = 'Aucun rappel pour le moment.';
$lang['ccp_call_now']                  = 'Appeler Maintenant';
$lang['ccp_callback_panel']            = 'Rappels à Effectuer';
$lang['ccp_refresh_callbacks']         = 'Actualiser';
$lang['ccp_scheduled_date']            = 'Date Prévue';
$lang['ccp_overdue']                   = 'En Retard';

// ── Fonctionnalité : Outils Admin ───────────────────────────────────────
$lang['ccp_reassign_lead']             = 'Réassigner le Prospect';
$lang['ccp_reassign_to']               = 'Réassigner à';
$lang['ccp_bulk_actions']              = 'Actions en Masse';
$lang['ccp_bulk_assign_agent']         = 'Assigner à un Agent';
$lang['ccp_bulk_move_stage']           = 'Déplacer vers une Étape';
$lang['ccp_bulk_assign_campaign']      = 'Assigner à une Campagne';
$lang['ccp_bulk_confirm']              = 'Appliquer à %d prospects sélectionnés ?';
$lang['ccp_select_items']              = 'Sélectionnez des prospects avec les cases à cocher';
$lang['ccp_items_selected']            = '%d prospects sélectionnés';
$lang['ccp_lead_reassigned']           = 'Prospect réassigné avec succès.';
$lang['ccp_bulk_action_complete']      = 'Action en masse effectuée sur %d prospects.';
$lang['ccp_bulk_action_select']        = '— Sélectionner une Action —';

// ── Fonctionnalité : Performance des Agents ─────────────────────────────
$lang['ccp_agent_performance']         = 'Performance des Agents';
$lang['ccp_total_leads_assigned']      = 'Prospects Assignés';
$lang['ccp_calls_today']               = 'Appels Aujourd\'hui';
$lang['ccp_rdv_this_week']             = 'RDV Cette Semaine';
$lang['ccp_view_leads']                = 'Voir les Prospects';

// ── Service INPI ────────────────────────────────────────────────────────
$lang['ccp_inpi_type']                 = 'Type INPI';
$lang['ccp_inpi_trademark']            = 'Marque';
$lang['ccp_inpi_patent']               = 'Brevet';
$lang['ccp_inpi_company_reg']          = 'Enregistrement Société';
$lang['ccp_inpi_other']                = 'Autre';
$lang['ccp_company_name']              = 'Nom de l\'Entreprise';

// ── Étapes Pipeline INPI ────────────────────────────────────────────────
$lang['ccp_stage_new_lead_inpi']       = 'Nouveau Prospect (INPI)';
$lang['ccp_stage_contacted_inpi']      = 'Contacté (INPI)';
$lang['ccp_stage_qualified_inpi']      = 'Qualifié (INPI)';
$lang['ccp_stage_rdv_scheduled_inpi']  = 'RDV Planifié (INPI)';
$lang['ccp_stage_file_in_progress']    = 'Dossier en Cours';
$lang['ccp_stage_signed_inpi']         = 'Signé (INPI)';
$lang['ccp_stage_rejected_inpi']       = 'Rejeté (INPI)';

// ── Équipes INPI ────────────────────────────────────────────────────────
$lang['ccp_team_legal_advisor']        = 'Conseiller Juridique';
$lang['ccp_team_inpi_agent']           = 'Agent INPI';

// ── Service Comptabilité ────────────────────────────────────────────────
$lang['ccp_accounting_type']           = 'Type de Comptabilité';
$lang['ccp_acct_tax']                  = 'Déclaration Fiscale';
$lang['ccp_acct_payroll']              = 'Paie';
$lang['ccp_acct_audit']                = 'Audit';
$lang['ccp_acct_advisory']             = 'Conseil';
$lang['ccp_acct_other']                = 'Autre';
$lang['ccp_annual_revenue']            = 'Chiffre d\'Affaires Annuel';

// ── Étapes Pipeline Comptabilité ────────────────────────────────────────
$lang['ccp_stage_new_lead_acct']       = 'Nouveau Prospect (Comptabilité)';
$lang['ccp_stage_contacted_acct']      = 'Contacté (Comptabilité)';
$lang['ccp_stage_qualified_acct']      = 'Qualifié (Comptabilité)';
$lang['ccp_stage_proposal_sent']       = 'Proposition Envoyée';
$lang['ccp_stage_client_signed']       = 'Client Signé';
$lang['ccp_stage_rejected_acct']       = 'Rejeté (Comptabilité)';

// ── Équipes Énergie ─────────────────────────────────────────────────────
$lang['ccp_team_confirmateur']         = 'Confirmateur MPR';
$lang['ccp_team_commercial']           = 'Commercial';
$lang['ccp_team_technique']            = 'Technique';

// ── Équipes Assurance ───────────────────────────────────────────────────
$lang['ccp_team_insurance_partner']    = 'Partenaire Assurance';
$lang['ccp_team_internal_agent']       = 'Agent Interne';
$lang['ccp_team_broker']               = 'Courtier';

// ── Équipes Comptabilité ────────────────────────────────────────────────
$lang['ccp_team_accountant']           = 'Comptable';
$lang['ccp_team_tax_advisor']          = 'Conseiller Fiscal';

// ── Types d'Intervention Énergie ────────────────────────────────────────
$lang['ccp_intervention_pre_visit']    = 'Pré-Visite';
$lang['ccp_intervention_energy_study'] = 'Étude Énergétique';
$lang['ccp_intervention_installation'] = 'Installation';
$lang['ccp_intervention_sav']          = 'Service Après-Vente';

// ── Types d'Intervention Partagés ───────────────────────────────────────
$lang['ccp_intervention_consultation']     = 'Consultation';
$lang['ccp_intervention_quote_review']     = 'Revue de Devis';
$lang['ccp_intervention_document_pickup']  = 'Récupération de Documents';
$lang['ccp_intervention_signing']          = 'Signature';
$lang['ccp_intervention_other']            = 'Autre';
$lang['ccp_intervention_file_review']      = 'Revue de Dossier';
$lang['ccp_intervention_tax_review']       = 'Revue Fiscale';

// ── Résultats d'Appels Supplémentaires ──────────────────────────────────
$lang['ccp_result_proposal_requested'] = 'Proposition Demandée';

// ── Extension / Blocage d'Appels ────────────────────────────────────────
$lang['ccp_no_extension_configured']   = 'Votre extension SIP n\'est pas configurée. Contactez votre administrateur.';
$lang['ccp_ext_not_configured']        = 'Extension Non Configurée';
$lang['ccp_ext_not_configured_hint']   = 'Votre extension SIP n\'est pas configurée. Les fonctions d\'appel ne sont pas disponibles.';
$lang['ccp_ext_contact_admin']         = 'Veuillez contacter votre administrateur pour configurer votre extension.';
$lang['ccp_your_extension']            = 'Votre Extension';
$lang['ccp_agent_extensions']          = 'Extensions des Agents';
$lang['ccp_ext_mismatch']              = 'Incohérence d\'extension — l\'extension envoyée ne correspond pas à votre extension assignée.';

// ── Chaînes UI JS (CCP_LANG) ────────────────────────────────────────────
$lang['ccp_lead_closed']               = 'Lead clôturé — aucun appel supplémentaire';
$lang['ccp_all_leads_processed']       = 'Tous les prospects traités !';
$lang['ccp_reload_hint']               = 'Rechargez la page pour actualiser la file';
$lang['ccp_schedule_callback']         = 'Planifier un Rappel';
$lang['ccp_confirm_callback']          = 'Confirmer le Rappel';
$lang['ccp_select_date_warning']       = 'Veuillez sélectionner une date pour le rappel.';
$lang['ccp_no_phone_number']           = 'Aucun numéro de téléphone trouvé.';
$lang['ccp_call_in_progress']          = 'Un appel est déjà en cours.';
$lang['ccp_softphone_unavailable']     = 'Widget softphone non disponible.';
$lang['ccp_server_error']              = 'Erreur serveur.';
$lang['ccp_extension']                 = 'Extension';

// ── Confidentialité & Sécurité des prospects ─────────────────────────────
$lang['ccp_privacy_settings']          = 'Confidentialité & Sécurité des Prospects';
$lang['ccp_privacy_settings_desc']     = 'Contrôler la façon dont les informations sensibles des prospects (ex. numéros de téléphone) sont affichées aux agents.';
$lang['ccp_hide_phone_numbers']        = 'Masquer les numéros de téléphone pour les agents non-admin';
$lang['ccp_hide_phone_numbers_help']   = 'Lorsque activé, les numéros de téléphone sont masqués (ex. ••••••••••) pour les agents. Le clic d\'appel compose via le PBX de façon sécurisée à partir de l\'ID prospect sans afficher le numéro.';
$lang['ccp_assigned_campaign']         = 'Campagne assignée';
$lang['ccp_no_campaign']               = 'Aucune campagne';
$lang['ccp_manage_campaigns']          = 'Gérer les campagnes';
$lang['ccp_phone_protected']           = 'Protégé (Cliquer pour appeler)';
$lang['ccp_active_campaign']           = 'Campagne';
$lang['ccp_switch_campaign']           = 'Changer de campagne';

$lang['ccp_originate_mode']                 = 'Mode d\'appel d\'extension';
$lang['ccp_originate_mode_help']            = 'Le canal Local est recommandé pour FreePBX afin de garantir l\'intégration complète du dialplan et l\'enregistrement des appels sortants sans doublons.';
$lang['ccp_originate_mode_local']           = 'Canal local (Local/ext@from-internal — Recommandé pour FreePBX)';
$lang['ccp_originate_mode_direct']          = 'Endpoint direct (PJSIP/ext ou SIP/ext)';
$lang['ccp_trunk_name']                     = 'Nom du Trunk PBX';
$lang['ccp_trunk_name_help']                = 'Nom du trunk sortant pour le fallback mobile (ex. Trunk_33547740462).';

// ── Enregistrement FreePBX ──────────────────────────────────────────────
$lang['ccp_force_record']                   = 'Support d\'enregistrement sortant FreePBX';
$lang['ccp_force_record_enabled']           = 'Activé (Transmettre variables sub-record-check & MixMonitor)';
$lang['ccp_force_record_disabled']          = 'Désactivé (Politiques par défaut du PBX)';
$lang['ccp_force_record_help']              = 'Transmet __FROMEXTEN, __AMPUSER et __REC_POLICY_MODE=force lors de l\'Originate AMI pour garantir exactement un enregistrement complet sans doublons.';
$lang['ccp_freepbx_recording_notice_title'] = 'Intégration d\'enregistrement FreePBX :';
$lang['ccp_freepbx_recording_notice_desc']  = 'L\'action AMI Originate transmet les variables <code>__FROMEXTEN</code>, <code>__AMPUSER</code> et <code>__REC_POLICY_MODE=force</code>, déclenchant <code>sub-record-check</code> sur la route sortante pour générer un seul fichier audio complet par appel sans doublons.';

