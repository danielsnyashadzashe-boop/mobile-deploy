import { defineLocale } from '../define';

// Sign-in screen and its alerts. "Access code" is the 6-digit code a manager
// generates for a guard; Zulu keeps it as the loanword "i-access code".
export default defineLocale({
  en: {
    'auth.welcome': 'Welcome Back',
    'auth.step': 'Step {current} of {total}',

    'auth.phone.subtitle': 'Enter your registered phone number',
    'auth.phone.label': 'Phone Number',
    'auth.phone.info': 'Use the phone number you registered with. Your manager will have given you an access code.',

    'auth.code.subtitle': 'Enter the 6-digit access code from your manager',
    'auth.code.label': 'Access Code',
    'auth.code.info': 'Your access code is provided by your manager when your account is set up. You can use it to sign in on any device.',

    'auth.signIn': 'Sign In',

    'auth.sessionEnded.title': 'Session Ended',
    'auth.sessionEnded.message': 'Your session has expired. Please sign in again.',
    'auth.sessionEnded.messageNewCode': 'Your session has expired. Please sign in again with a new access code from your manager.',

    'auth.invalidNumber.title': 'Invalid Number',
    'auth.invalidNumber.message': 'Please enter a valid South African phone number.',
    'auth.invalidCode.title': 'Invalid Code',
    'auth.invalidCode.message': 'Please enter the 6-digit access code from your manager.',

    'auth.failed.title': 'Sign In Failed',
    'auth.failed.message': 'Sign in failed. Please try again.',
    'auth.expired.title': 'Access Code Expired',
    'auth.expired.message': 'Your access code has expired. Please contact your manager to generate a new one — it only takes a moment.',
    'auth.noCode.title': 'No Access Code Set',
    'auth.noCode.message': 'Your account does not have an active access code. Please ask your manager to generate one for you from the admin portal.',
    'auth.incorrect.title': 'Incorrect Details',
    'auth.incorrect.message': 'The phone number or access code you entered is incorrect. Please double-check and try again.',
    'auth.inactive.title': 'Account Inactive',
    'auth.inactive.message': 'Your account is currently inactive. Please contact your manager to have it reactivated.',
    'auth.connection.title': 'Connection Problem',
    'auth.connection.message': 'Could not reach the server. Please check your internet connection and try again.',
  },
  zu: {
    'auth.welcome': 'Siyakwamukela futhi',
    'auth.step': 'Isinyathelo {current} kwezi-{total}',

    'auth.phone.subtitle': 'Faka inombolo yefoni oyibhalisile',
    'auth.phone.label': 'Inombolo yefoni',
    'auth.phone.info': 'Sebenzisa inombolo yefoni obhalise ngayo. I-access code uyithola kumphathi wakho.',

    'auth.code.subtitle': 'Faka i-access code yezinombolo ezi-6 evela kumphathi wakho',
    'auth.code.label': 'I-access code',
    'auth.code.info': 'Umphathi wakho ukunika i-access code uma i-akhawunti yakho isethwa. Ungayisebenzisa ukungena kunoma iyiphi ifoni.',

    'auth.signIn': 'Ngena',

    'auth.sessionEnded.title': 'I-session iphelile',
    'auth.sessionEnded.message': 'I-session yakho iphelile. Sicela ungene futhi.',
    'auth.sessionEnded.messageNewCode': 'I-session yakho iphelile. Sicela ungene futhi nge-access code entsha evela kumphathi wakho.',

    'auth.invalidNumber.title': 'Inombolo ayilungile',
    'auth.invalidNumber.message': 'Sicela ufake inombolo yefoni yaseNingizimu Afrika elungile.',
    'auth.invalidCode.title': 'I-code ayilungile',
    'auth.invalidCode.message': 'Sicela ufake i-access code yezinombolo ezi-6 evela kumphathi wakho.',

    'auth.failed.title': 'Ukungena kwehlulekile',
    'auth.failed.message': 'Akukwazekanga ukungena. Sicela uzame futhi.',
    'auth.expired.title': 'I-access code iphelelwe yisikhathi',
    'auth.expired.message': 'I-access code yakho iphelelwe yisikhathi. Sicela uxhumane nomphathi wakho akwenzele entsha — kuthatha umzuzwana nje.',
    'auth.noCode.title': 'Ayikho i-access code',
    'auth.noCode.message': 'I-akhawunti yakho ayinayo i-access code esebenzayo. Sicela ucele umphathi wakho akwenzele yona ku-admin portal.',
    'auth.incorrect.title': 'Ama-details awalungile',
    'auth.incorrect.message': 'Inombolo yefoni noma i-access code oyifakile ayilungile. Sicela uhlole kahle bese uzama futhi.',
    'auth.inactive.title': 'I-akhawunti ayisebenzi',
    'auth.inactive.message': 'I-akhawunti yakho ayisebenzi okwamanje. Sicela uxhumane nomphathi wakho ukuze ayivule futhi.',
    'auth.connection.title': 'Inkinga ye-network',
    'auth.connection.message': 'Asikwazanga ukuxhumana ne-server. Sicela uhlole i-data noma i-internet yakho bese uzama futhi.',
  },
  fr: {
    'auth.welcome': 'Bon retour',
    'auth.step': 'Étape {current} sur {total}',

    'auth.phone.subtitle': 'Saisissez votre numéro de téléphone enregistré',
    'auth.phone.label': 'Numéro de téléphone',
    'auth.phone.info': "Utilisez le numéro de téléphone avec lequel vous vous êtes inscrit. Votre responsable vous a remis un code d'accès.",

    'auth.code.subtitle': "Saisissez le code d'accès à 6 chiffres fourni par votre responsable",
    'auth.code.label': "Code d'accès",
    'auth.code.info': "Votre responsable vous remet votre code d'accès lors de la création de votre compte. Il vous permet de vous connecter sur n'importe quel appareil.",

    'auth.signIn': 'Se connecter',

    'auth.sessionEnded.title': 'Session expirée',
    'auth.sessionEnded.message': 'Votre session a expiré. Veuillez vous reconnecter.',
    'auth.sessionEnded.messageNewCode': "Votre session a expiré. Veuillez vous reconnecter avec un nouveau code d'accès fourni par votre responsable.",

    'auth.invalidNumber.title': 'Numéro invalide',
    'auth.invalidNumber.message': 'Veuillez saisir un numéro de téléphone sud-africain valide.',
    'auth.invalidCode.title': 'Code invalide',
    'auth.invalidCode.message': "Veuillez saisir le code d'accès à 6 chiffres fourni par votre responsable.",

    'auth.failed.title': 'Échec de la connexion',
    'auth.failed.message': 'La connexion a échoué. Veuillez réessayer.',
    'auth.expired.title': "Code d'accès expiré",
    'auth.expired.message': "Votre code d'accès a expiré. Contactez votre responsable pour en obtenir un nouveau : cela ne prend qu'un instant.",
    'auth.noCode.title': "Aucun code d'accès",
    'auth.noCode.message': "Votre compte n'a pas de code d'accès actif. Demandez à votre responsable de vous en créer un depuis le portail d'administration.",
    'auth.incorrect.title': 'Informations incorrectes',
    'auth.incorrect.message': "Le numéro de téléphone ou le code d'accès saisi est incorrect. Vérifiez-les et réessayez.",
    'auth.inactive.title': 'Compte inactif',
    'auth.inactive.message': 'Votre compte est actuellement inactif. Contactez votre responsable pour le faire réactiver.',
    'auth.connection.title': 'Problème de connexion',
    'auth.connection.message': 'Impossible de joindre le serveur. Vérifiez votre connexion Internet et réessayez.',
  },
});
