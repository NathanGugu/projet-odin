"use strict";

// Chargement des modules 
const express = require('express');
const app = express();
const server = app.listen(8082, function () {
    console.log("C'est parti ! En attente de connexion sur le port 8082...");
});

// Ecoute sur les websockets
const { Server } = require("socket.io");
const io = new Server(server);

// Configuration d'express pour utiliser le répertoire "public"
app.use(express.static('public'));
// set up to serve default file 
app.get('/', function (req, res) {
    res.sendFile(__dirname + '/public/odin.html');
});


// Parties en cours 
let parties = {};
// Compteur de parties 
let compteur = 0;

const valeurs = ['1', '2', '3', '4', '5', '6', '7', '8', '9'];
const couleurs = ['R', 'V', 'B', 'J', 'N', 'O'];

/**
 * Création et mélange d'un paquet de cartes.
 * @returns paquet mélangé
 */
function creerPaquet() {
    let paquet = [];
    // créer les cartes
    for (let couleur of couleurs) {
        for (let valeur of valeurs) {
            paquet.push({ valeur, couleur });
        }
    }
    // mélanger les cartes
    for (let i = paquet.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [paquet[i], paquet[j]] = [paquet[j], paquet[i]];
    }

    console.log("--- Paquet de Cartes Initialisé et Mélangé (52 cartes) ---");
    console.log(paquet);
    console.log("---------------------------------------------------------");

    return paquet;
}

/**
 * Initialisation du jeu de cartes pour une partie.
 * @param jeu - le jeu en cours
 */
function initialiserJeuDeCartes(jeu) {
    let paquet = creerPaquet();
    // Distribution de 9 cartes
    jeu.joueurs.forEach(joueur => {
        joueur.main = paquet.splice(0, 9);
    });
    jeu.defausse = [];
    jeu.surLaTable = [];
    console.log("-> Paquet créé et distribué.");
}



/**
 *  Suppression de la partie (réinit joueurs);
 *  @param partie
 */
function supprimerPartie(partie) {
    console.log("Suppression de la partie " + partie);
    delete parties[partie];
}


/**********************************************************************
 ***                      Gestion des websockets                    ***
 **********************************************************************/

// réception d'une connexion
io.on('connection', function (socket) {

    // message de debug
    console.log("Un client s'est connecté");

    let index = -1;     // -1 : en attente de partie, 0 ou 1 position dans le tableau de joueurs. 
    let partie = null;    // numéro de partie à laquelle participe le joueur

    socket.on("demarrer", function () {

        // si le joueur est déjà en train de jouer à une partie
        if (index != -1) {
            socket.emit("erreur", "Joueur déjà connecté.");
            return;
        }

        // assignation d'une place au joueur
        if (parties[compteur] && parties[compteur].joueurs.length < 3) {
            partie = compteur;
            index = parties[partie].joueurs.length;
        }
        else {
            // creation d'une nouvelle partie 
            compteur++;
            partie = compteur;
            parties[partie] = {
                joueurs: [],
                courant: -1,
                premierJoueurIndex: -1, //pour gerer le joueur qui commence au prochaines manches
                defausse: [],
                scores: [0, 0, 0],
                nbPassesConsecutives: 0,
            };
            index = 0;
        }


        parties[partie].joueurs[index] = { socket: socket, main: [] }; // main vide au début
        console.log(" -> joueur ajouté à la partie " + partie + ", à l'indice " + index);

        if (parties[partie].joueurs.length == 3) {
            // les deux joueurs sont prêts
            console.log("Début de la partie " + partie);

            initialiserJeuDeCartes(parties[partie]);

            let tabTailles = getTaillesMains(parties[partie]);

            let premier = (Math.random() * 3) | 0;
            parties[partie].courant = premier;
            parties[partie].premierJoueurIndex = premier;

            parties[partie].joueurs.forEach((joueur, i) => {

                //info a envoyer au joueur
                let infosDemarrage = {
                    monIndex: i,
                    joueurCourant: parties[partie].courant,
                    maMain: joueur.main,
                    defausse: parties[partie].defausse,
                    taillesMains: tabTailles
                };

                if (i === parties[partie].courant) {
                    joueur.socket.emit("a_toi", infosDemarrage);
                } else {
                    joueur.socket.emit("a_l_autre", infosDemarrage);
                }
            });
        }
        else {
            // seul le joueur présent est là
            socket.emit("en_attente", "En attente d' autre joueurs.");
        }
    });

    socket.on("jouer_coup", function (tabCartes) {

        let leJeu = parties[partie];
        let joueur = leJeu.joueurs[index];

        //evite les pb d'indice
        tabCartes.carte_jouer.sort((a, b) => b - a);

        let cartesJouees = [];

        leJeu.nbPassesConsecutives = 0;

        //retire les cartes de la main
        tabCartes.carte_jouer.forEach(i => {
            if (joueur.main[i]) {
                let carte = joueur.main.splice(i, 1)[0];
                cartesJouees.push(carte);
            }
        });

        //tri pour l'affichage
        cartesJouees.sort((a, b) => parseInt(b.valeur) - parseInt(a.valeur));

        //ajoute de la carte récupérée
        if (leJeu.surLaTable.length > 0 && tabCartes.carte_recup != null) {
            joueur.main.push(leJeu.surLaTable[tabCartes.carte_recup]);
        }

        leJeu.surLaTable = cartesJouees;

        // vérif fin de manche
        if (joueur.main.length == 0) {

            //calcule des points
            leJeu.joueurs.forEach((j, i) => {
                let nbPoints = j.main.length;
                leJeu.scores[i] += nbPoints;
            });

            //vérif si la partie et terminé
            let partieTerminee = false;
            for (let i = 0; i < leJeu.scores.length; i++) {
                if (leJeu.scores[i] >= 15) {
                    partieTerminee = true;
                }
            }

            if (partieTerminee == true) {
                let scoreMin = leJeu.scores[0];
                let indexGagnant = 0;

                //cherche le plus petit score
                for (let i = 1; i < leJeu.scores.length; i++) {
                    if (leJeu.scores[i] < scoreMin) {
                        scoreMin = leJeu.scores[i];
                        indexGagnant = i;
                    }
                }

                console.log("fin de parti, gagnant : " + (indexGagnant + 1));

                //envoi a tout le monde, affiche le gagnant de la partie
                leJeu.joueurs.forEach((j, i) => {
                    j.socket.emit("fin_partie", {
                        message: "partie terminee gagnant : joueur " + (indexGagnant + 1) + " avec " + scoreMin + " points.",
                        scores: leJeu.scores
                    });
                });
                supprimerPartie(partie);
                return;
            }

            //envoi a tout le monde, affiche le gagnant de la manche avec le  nombre de point recu
            leJeu.joueurs.forEach((j, i) => {
                j.socket.emit("fin_manche", {
                    vainqueur: index,
                    message: `le joueur ${index + 1} gagne la manche! points : ${leJeu.scores[i]}`
                });
            });

            //relance nouvel manche
            initialiserJeuDeCartes(leJeu);

            //gere le joueur qui commence la manche
            let ancienPremier = leJeu.premierJoueurIndex;
            let newPremier = (ancienPremier + 1) % 3;
            leJeu.premierJoueurIndex = newPremier;
            leJeu.courant = newPremier;
            let tabTailles = getTaillesMains(leJeu);


            //envoi des nouvelles mains aux joueurs
            leJeu.joueurs.forEach((j, i) => {
                let infos = {
                    monIndex: i,
                    joueurCourant: leJeu.courant,
                    maMain: j.main,
                    defausse: leJeu.defausse,
                    surLaTable: leJeu.surLaTable,
                    scores: leJeu.scores,
                    taillesMains: tabTailles
                };

                if (i === leJeu.courant) {
                    j.socket.emit("a_toi", infos);
                } else {
                    j.socket.emit("a_l_autre", infos);
                }
            });

            return;
        }


        //suite du jeu (pas de fin de manche)

        //passage au joueur suivant
        leJeu.courant = (leJeu.courant + 1) % 3;
        let tabTailles = getTaillesMains(leJeu);

        //envoi l'etat du jeu mis à jour
        leJeu.joueurs.forEach((j, i) => {
            let infos = {
                monIndex: i,
                joueurCourant: leJeu.courant,
                maMain: j.main,
                defausse: leJeu.defausse,
                surLaTable: leJeu.surLaTable,
                taillesMains: tabTailles
            };

            if (i === leJeu.courant) {
                j.socket.emit("a_toi", infos);
            } else {
                j.socket.emit("a_l_autre", infos);
            }
        });

    });

    //le joueur passe son tour
    socket.on("passer", function () {

        let leJeu = parties[partie];
        console.log("passe son tour");

        leJeu.nbPassesConsecutives = leJeu.nbPassesConsecutives + 1;

        //si tout le monde pass on vide  la table
        if (leJeu.nbPassesConsecutives >= 2) {
            console.log("tout le monde a passé");
            leJeu.surLaTable = [];

            leJeu.nbPassesConsecutives = 0;
        }

        //joueur suivant
        leJeu.courant = (leJeu.courant + 1) % 3;
        let tabTailles = getTaillesMains(leJeu);

        leJeu.joueurs.forEach((j, i) => {
            let infos = {
                monIndex: i,
                joueurCourant: leJeu.courant,
                maMain: j.main,
                defausse: leJeu.defausse,
                surLaTable: leJeu.surLaTable,
                taillesMains: tabTailles
            };

            if (i === leJeu.courant) {
                j.socket.emit("a_toi", infos);
            } else {
                j.socket.emit("a_l_autre", infos);
            }
        });
    });

    /**
     * 
     * @param  leJeu - le jeu en cours
     * @returns tableau des tailles des mains des joueurs
     */
    function getTaillesMains(leJeu) {
        let tableauTailles = [];
        for (let k = 0; k < leJeu.joueurs.length; k++) {
            tableauTailles.push(leJeu.joueurs[k].main.length);
        }
        return tableauTailles;
    }


    /** 
     *  Gestion des déconnexions
     */
    socket.on("disconnect", function () {
        console.log("Déconnexion d'un client");
        if (index >= 0 && parties[partie]) {
            console.log("fin de la partie (abandon) : un joueur est parti.");

            parties[partie].joueurs.forEach((joueur, i) => {
                if (joueur && i !== index) {

                    joueur.socket.emit("fin_partie", {
                        message: "Partie terminée ! Un adversaire s'est déconnecté.",
                        scores: parties[partie].scores
                    });
                }
            });
            supprimerPartie(partie);
        }
    });
});


// VerificationGagnantPli() {
    //     if(this.plateau.length === this.joueurs.length){
            for (let i = 0; i < this.plateau.length; i++) {
                if(this.plateau[i].carte.type === "SKULLKING"){
                    return joueur; // SKULLKING wins
                }else if(this.plateau[i].carte.type === "SKULLKING" && this.plateau.some(p => p.carte.type === "SIRENE" && this.plateau[i].carte.type === "PIRATE")){
                    return this.plateau.find(p => p.carte.type === "SIRENE").joueur;
                }
                if (this.plateau.some(p => p.carte.type === "PIRATE") && this.plateau.some(p => p.carte.type === "SIRENE")) {
                        return this.plateau.find(p => p.carte.type === "SIRENE").joueur; // SIRENE wins over PIRATE
                    }
                    else
                }
    //         console.log("Vérification du gagnant du pli");
    //         this.plateau.forEach(carte => {
    //             if (carte.couleur === "jaune") {
    //                 console.log("Première carte jaune jouée");
    //             }
    //         });

    //     }
    
    // }
    

    / }
    // VerificationGagnantPli() {
    //     if(this.plateau.length === this.joueurs.length){
            for (let i = 0; i < this.plateau.length; i++) {
                if(this.plateau[i].carte.type === "SKULLKING"){
                    return joueur; // SKULLKING wins
                }else if(this.plateau[i].carte.type === "SKULLKING" && this.plateau.some(p => p.carte.type === "SIRENE" && this.plateau[i].carte.type === "PIRATE")){
                    return this.plateau.find(p => p.carte.type === "SIRENE").joueur;
                }
                if (this.plateau.some(p => p.carte.type === "PIRATE") && this.plateau.some(p => p.carte.type === "SIRENE")) {
                        return this.plateau.find(p => p.carte.type === "SIRENE").joueur; // SIRENE wins over PIRATE
                    }
                    else
                }
    //         console.log("Vérification du gagnant du pli");
    //         this.plateau.forEach(carte => {
    //             if (carte.couleur === "jaune") {
    //                 console.log("Première carte jaune jouée");
    //             }
    //         });

    //     }


    resoudrePli() {
        console.log("Le pli est terminé, calcul du gagnant... | A FAIRE !!");
        // TOODOOOOO : logique de résolution du pli
        if(this.plateau.length === this.joueurs.length){
            let CarteGagnant = this.plateau[0];
            const hasSirene = this.plateau.some(p => p.carte.type === "SIRENE");
            const hasPirate = this.plateau.some(p => p.carte.type === "PIRATE");
            const hasSkullking = this.plateau.some(p => p.carte.type === "SKULLKING");

            //Ordre des verifications :     
            // Sirene avce un Skullking et peu importe les autres
            // SKULLKING sans Sirene
            // Pirate sans SKULLKING
            // SIRENE sans Pirate ni Skullking

            if(hasSkullking && hasSirene){
                return this.plateau.find(p => p.carte.type === "SIRENE").joueur;
            }

            if(hasSkullking){
                return this.plateau.find(p => p.carte.type === "SKULLKING").joueur;
            }

            if(hasPirate){
                return this.plateau.find(p => p.carte.type === "PIRATE").joueur;
            }

            if(hasSirene){
                return this.plateau.find(p => p.carte.type === "SIRENE").joueur;
            }

            // Verification nombre:
            for (let i = 0; i < this.plateau.length; i++) {
                const carteI = this.plateau[i].carte;

                // Carte de la couleur demandée
                if(carteI.couleur === this.plateau[0].carte.couleur){
                    if(CarteGagnant.carte.couleur !== "NOIR"){
                        if(carteI.value > CarteGagnant.carte.value){
                            CarteGagnant = this.plateau[i];
                        }
                    }
                // Carte de couleur NOIR
                }else if(carteI.couleur === "NOIR"){
                    if(CarteGagnant.carte.couleur !== "NOIR"){
                        CarteGagnant = this.plateau[i];
                    }else if(carteI.value > CarteGagnant.carte.value){
                        CarteGagnant = this.plateau[i];
                    }
                }
            }
            return CarteGagnant.joueur;
        }
        this.lancerNouveauPli();
    }