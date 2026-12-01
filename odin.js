document.addEventListener("DOMContentLoaded", function () {

    // socket ouverte vers le serveur
    let sock = io.connect();

    //choix carte
    let selection = [];
    let choixCarteTable = null;
    let cartesSurLaTable = [];
    let nbDeCartes = 0;
    let mainJoueur = [];

    sock.emit("demarrer");

    /******************************************************************
     *                  affichage des cartes                        *
     ******************************************************************/

    sock.on("a_toi", function (data) {

        //remet a 0 le tab de selection
        selection = [];
        choixCarteTable = null;
        mainJoueur = data.maMain;

        nbDeCartes = data.maMain.length;

        //main du joueur
        console.log(data.maMain);
        document.getElementById("cartes").innerHTML = "";
        document.getElementById("cartes").appendChild(afficherMain(data.maMain));
        let ancienPaquet = document.querySelector("section:nth-of-type(1)").querySelector("table");
        if (ancienPaquet) {
            document.querySelector("section:nth-of-type(1)").querySelector("table").remove();
            document.querySelector("section:nth-of-type(2)").querySelector("table").remove();
        }
        document.querySelector("section:nth-of-type(1)").appendChild(afficherMainAutre(data.taillesMains[(data.monIndex + 1) % 3]));
        document.querySelector("section:nth-of-type(2)").appendChild(afficherMainAutre(data.taillesMains[(data.monIndex + 2) % 3]));

        //cartes surla table
        document.getElementById("cartes-table").innerHTML = "";
        if (data.surLaTable) {
            document.getElementById("cartes-table").appendChild(afficherTable(data.surLaTable, true));
        }

        //gerer l'affichage du btn valider
        if (btnValider) {
            btnValider.disabled = false;
            btnValider.textContent = "Valider";
            btnValider.style.cursor = "pointer";
        }

        //affichage du btn passe
        if (btnPasser) {
            btnPasser.disabled = false;
            btnPasser.style.cursor = "pointer";
        }

        modifAffichageScores(data.scores);
        document.getElementById("monPaquet").innerHTML = `votre paquet: j${data.monIndex + 1}`;
        document.getElementById("paquet-j1").innerHTML = `paquet j${(data.monIndex + 1) % 3 + 1}`;
        document.getElementById("paquet-j2").innerHTML = `paquet j${(data.monIndex + 2) % 3 + 1}`;

    });

    sock.on("a_l_autre", function (data) {

        //remet a 0 le tab de selection
        selection = [];
        choixCarteTable = null;

        //main du joueur
        console.log(data.maMain);
        document.getElementById("cartes").innerHTML = "";
        document.getElementById("cartes").appendChild(afficherMain(data.maMain));
        let ancienPaquet = document.querySelector("section:nth-of-type(1)").querySelector("table");
        if (ancienPaquet) {
            document.querySelector("section:nth-of-type(1)").querySelector("table").remove();
            document.querySelector("section:nth-of-type(2)").querySelector("table").remove();
        }
        document.querySelector("section:nth-of-type(1)").appendChild(afficherMainAutre(data.taillesMains[(data.monIndex + 1) % 3]));
        document.querySelector("section:nth-of-type(2)").appendChild(afficherMainAutre(data.taillesMains[(data.monIndex + 2) % 3]));

        //cartes sur la table
        document.getElementById("cartes-table").innerHTML = "";
        if (data.surLaTable) {
            document.getElementById("cartes-table").appendChild(afficherTable(data.surLaTable, false));
        }

        //gerer l'affichage du btn valider
        if (btnValider) {
            btnValider.disabled = true;
            btnValider.textContent = "Attente...";
            btnValider.style.cursor = "not-allowed";
        }

        //affichage du btn passer
        if (btnPasser) {
            btnPasser.disabled = true;
            btnPasser.style.cursor = "not-allowed";
        }

        modifAffichageScores(data.scores);
        document.getElementById("monPaquet").innerHTML = `votre paquet: j${data.monIndex + 1}`;
        document.getElementById("paquet-j1").innerHTML = `paquet j${(data.monIndex + 1) % 3 + 1}`;
        document.getElementById("paquet-j2").innerHTML = `paquet j${(data.monIndex + 2) % 3 + 1}`;


    });

    sock.on("fin_manche", function (data) {
        console.log("manche terminee");

        modifAffichageScores(data.scores);

        alert(data.message);
    });

    sock.on("fin_partie", function (data) {
        modifAffichageScores(data.scores);

        alert(data.message);

        location.reload();
    });

    /**
     * Affiche la main du joueur.
     * @param array - Tableau d'objets représentant les cartes du joueur (valeur, couleur).
     * @returns - paquet retourne la table contenant les cartes
     */
    function afficherMain(array) {
        const paquet = document.createElement("table");
        paquet.className = "Main";
        const tr = document.createElement("tr");
        // let h = 0;
        for (let i = 0; i < array.length; i++) {
            const td = document.createElement("td");
            td.className = "carte";
            td.innerHTML = array[i].valeur + "<br>" + array[i].couleur;
            td.dataset.index = i;
            td.classList.add(array[i].couleur);
            td.style = " box-shadow: 5px 5px 15px rgba(0, 0, 0, 0.4); cursor: pointer; border : 0px;);";
            tr.appendChild(td);
        }
        paquet.appendChild(tr);

        //clique sur les cartes
        paquet.addEventListener("click", function (e) {

            let carte = e.target.closest("td");

            let idCarte = parseInt(carte.dataset.index);
            console.log("clic sur carte :", idCarte);

            //retrait
            if (selection.includes(idCarte)) {
                selection = selection.filter(item => item !== idCarte);
                carte.style = "";

                //ajout
            } else {
                selection.push(idCarte);
                carte.style = "transform: translateY(-30px); box-shadow: 5px 5px 15px rgba(0, 0, 0, 0.4); cursor: pointer; border : 0px;";
            }

            console.log("selection :", selection);
            console.log("selection trier :", trierCartes(selection, array));
        });
        return paquet;
    }

    /**
     * Affiche la main des autres joueurs.
     * @param array - Tableau d'objets représentant les cartes du joueur (valeur, couleur).
     * @returns - paquet retourne la table contenant les cartes
     */
    function afficherMainAutre(nbCartes) {
        const paquet = document.createElement("table");
        paquet.className = "mainAutre";
        const tr = document.createElement("tr");
        for (let i = 0; i < nbCartes; i++) {
            const td = document.createElement("td");
            td.className = "carte";

            tr.appendChild(td);
        }
        paquet.appendChild(tr);
        return paquet;
    }

    /**
     * Affiche les cartes sur la table.
     * @param array - Tableau d'objets représentant les cartes sur la table.
     * @param peut_jouer - Indique si le joueur peut jouer ou non.
     * @returns paquet - return une table contenant les cartes sur la table.
     */
    function afficherTable(array, peut_jouer) {

        cartesSurLaTable = array

        const paquet = document.createElement("table");
        paquet.className = "Main";

        if (!peut_jouer) {
            paquet.style = "pointer-events: none;";
        }

        const tr = document.createElement("tr");

        if (array && array.length > 0) {
            for (let i = 0; i < array.length; i++) {
                const td = document.createElement("td");
                td.className = "carte";
                td.dataset.index = i;
                td.classList.add(array[i].couleur);
                td.innerHTML = array[i].valeur + "<br>" + array[i].couleur;
                tr.appendChild(td);
            }
        }
        paquet.appendChild(tr);

        paquet.addEventListener("click", function (e) {

            let carte = e.target.closest("td");

            let idCarte = parseInt(carte.dataset.index);
            console.log("clic sur carte :", idCarte);

            let toutesLesCartes = paquet.querySelectorAll("td");
            toutesLesCartes.forEach(td => {
                td.style = "";
            });

            //retrait
            if (choixCarteTable === idCarte) {
                choixCarteTable = null;
                carte.style = "";


                //ajout
            } else {
                choixCarteTable = idCarte;
                carte.style = "transform: translateY(-30px); box-shadow: 5px 5px 15px rgba(0, 0, 0, 0.4); cursor: pointer; border : 0px;";
            }
        });
        return paquet;
    }

    /******************************************************************
     *                   jouer une carte                        *
     ******************************************************************/


    const btnValider = document.getElementById("ValiderCartes");

    /**
     * Trie les cartes sélectionnées par valeur.
     * @param selection - Tableau d'indices des cartes sélectionnées.
     * @param main - Tableau d'objets représentant la main du joueur.
     * @returns selectionTrier - Tableau d'objets représentant les cartes triées.
     */
    function trierCartes(selection, main) {
        let selectionTrier = selection.map(index => main[index]);
        selectionTrier.sort(function (a, b) {
            return parseInt(b.valeur) - parseInt(a.valeur);
        });
        return selectionTrier;
    }

    /**
     * Trie les indices des cartes sélectionnées par valeur.
     * @param selection - Tableau d'indices des cartes sélectionnées.
     * @param main - Tableau d'objets représentant la main du joueur.
     * @returns selectionTrier - Tableau d'indices triés des cartes.
     */
    function trierIndices(selection, main) {
        let tabTemp = selection.map(index => ({ index: index, valeur: main[index].valeur }));
        tabTemp.sort((a, b) => (b.valeur - a.valeur));
        let selectionTrier = tabTemp.map(item => item.index);
        return selectionTrier;
    }

    /**
     * Concatène les valeurs des cartes en une seule valeur.
     * @param carte - Tableau d'objets représentant les cartes.
     * @returns valeur - Valeur concaténée des cartes.
     */
    function getValeurConcatenee(carte) {
        const valeurStr = carte.map(carte => carte.valeur).join('');
        return parseInt(valeurStr);
    }

    /**
     * Gère la logique pour jouer une carte.
     * Écoute l'événement de clic sur le bouton de validation et effectue les vérifications nécessaires avant d'envoyer le coup au serveur.
     * 
     */
    function jouerCarte() {

        if (btnValider) {
            btnValider.addEventListener("click", function () {
                let selectionTrier = trierCartes(selection, mainJoueur);
                let selectionIndicesTrier = trierIndices(selection, mainJoueur);
                let cartesJoueesConcatenees = getValeurConcatenee(selectionTrier);
                let cartesTableConcatenees = getValeurConcatenee(cartesSurLaTable);
                let fin = (selection.length == nbDeCartes);
                let memeCouleur = selection.every(index => mainJoueur[index].couleur === mainJoueur[selection[0]].couleur);
                let memeValeur = selection.every(index => mainJoueur[index].valeur === mainJoueur[selection[0]].valeur);

                if (selection.length < 1) {
                    alert("selectionnez 1 ou plusieurs cartes !");
                    return;
                }

                if (selection.length > cartesSurLaTable.length + 1) {
                    alert("selectionnez au plus " + (cartesSurLaTable.length + 1) + " cartes !");
                    return;
                }

                if (cartesJoueesConcatenees < cartesTableConcatenees) {
                    alert(`Les cartes jouées (${cartesJoueesConcatenees}) doivent être strictement supérieures aux cartes sur la table (${cartesTableConcatenees}) !`);
                    return;
                }

                if (selection.length > 1) {
                    if (!memeCouleur && !memeValeur) {
                        alert("les cartes doivent être de la même valeur ou de la même couleur !");
                        return;
                    }
                }

                if (!fin && cartesSurLaTable.length > 0 && choixCarteTable === null) {
                    alert("choisissez une carte a recuperer sur la table!");
                    return;
                }



                console.log("selection trier :", selectionTrier);
                console.log("Selection concatenee :", cartesJoueesConcatenees);
                console.log("cartes table concatenee :", cartesTableConcatenees);
                console.log("envoi du coup :", selectionIndicesTrier);

                console.log("carte recup :", choixCarteTable);

                sock.emit("jouer_coup", { carte_jouer: selectionIndicesTrier, carte_recup: choixCarteTable });

                //remet a 0 le tab de selection
                selection = [];
                selectionTrier = [];
                selectionIndicesTrier = [];
                choixCarteTable = null;

            });
        }
    }
    jouerCarte();


    const btnPasser = document.getElementById("PasserTour");

    if (btnPasser) btnPasser.disabled = true;

    if (btnPasser) {
        btnPasser.addEventListener("click", function () {
            console.log("passe son tour");
            
            sock.emit("passer");
            //remet a 0 le tab de selection
            selection = [];
            choixCarteTable = null;
        });
    }

    const DARKMODE = "darkmode";
    const btnDarkmode = document.getElementById("btn-darkmode");
    if (localStorage.getItem(DARKMODE) === "true") {
        document.body.classList.add("dark");
    }
    
    if (btnDarkmode) {
        btnDarkmode.addEventListener("click", function () {
            document.body.classList.toggle("dark");
            localStorage.setItem(DARKMODE, document.body.classList.contains("dark"));
    });
}


    function modifAffichageScores(scores) {
        const divScores = document.getElementById("tabScores");
        if (divScores && scores) {
            divScores.innerHTML = `Scores : 
                <span>J1: ${scores[0]}</span> | 
                <span>J2: ${scores[1]}</span> | 
                <span>J3: ${scores[2]}</span>`;
        }
    }

});