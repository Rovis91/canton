# Réécrit le fichier d'une goule en plus petit, sans rien qui se voie : nombres entiers au lieu de décimaux (extension KHR_mesh_quantization,
# lue telle quelle par GLTFLoader), sommets rangés dans l'ordre où ils servent, mouvements lents gardés à quinze images par seconde, et les
# pistes qui ne bougent rien ôtées. Les positions restent en mètres. Appelé par goules.py ; sur un fichier déjà tassé, ne change plus rien.
import json, struct
import numpy as np

GENRES = {5120: "i1", 5121: "u1", 5122: "<i2", 5123: "<u2", 5125: "<u4", 5126: "<f4"}
TAILLES = {"SCALAR": 1, "VEC2": 2, "VEC3": 3, "VEC4": 4, "MAT4": 16}
PAS_UV = 1 / 8192  # mètres par unité de l'uv de matière
LENT = 40  # à partir de tant d'images, une sur deux suffit


def tasser(chemin):
    octets = open(chemin, "rb").read()
    n = struct.unpack_from("<I", octets, 12)[0]
    g, bin_ = json.loads(octets[20:20 + n]), octets[28 + n:]
    if g["scenes"][0].get("extras", {}).get("pasUv"):
        return

    def lire(i):
        a = g["accessors"][i]
        v, t, k = g["bufferViews"][a["bufferView"]], np.dtype(GENRES[a["componentType"]]), TAILLES[a["type"]]
        assert "byteStride" not in v and "sparse" not in a, "forme de fichier inattendue"
        x = np.frombuffer(bin_, t, a["count"] * k, v.get("byteOffset", 0) + a.get("byteOffset", 0)).reshape(-1, k)
        return x / np.iinfo(t).max if a.get("normalized") else x.copy()

    vues, acces, morceaux, taille = [], [], [], 0

    def ecrire(x, forme, cible=None, norme=False, bornes=False):
        nonlocal taille
        k, t = x.shape[1], x.dtype
        cale = -(k * t.itemsize) % 4 if cible == 34962 else 0  # un sommet tient sur un multiple de quatre octets
        o = (np.concatenate([x, np.zeros((len(x), cale // t.itemsize), t)], 1) if cale else x).tobytes()
        o += b"\0" * (-len(o) % 4)
        vues.append({"buffer": 0, "byteOffset": taille, "byteLength": len(o), **({"byteStride": k * t.itemsize + cale} if cible == 34962 else {}), **({"target": cible} if cible else {})})
        genre = next(c for c, nom in GENRES.items() if np.dtype(nom) == t)
        acces.append({"bufferView": len(vues) - 1, "componentType": genre, "count": len(x), "type": forme, **({"normalized": True} if norme else {}),
                      **({"min": x.min(0).tolist(), "max": x.max(0).tolist()} if bornes else {})})
        morceaux.append(o)
        taille += len(o)
        return len(acces) - 1

    for p in [p for m in g.get("meshes", []) for p in m["primitives"]]:
        A = {cle: lire(i) for cle, i in p["attributes"].items()}
        index = lire(p["indices"]).ravel()
        _, premier = np.unique(index, return_index=True)
        ordre = index[np.sort(premier)]  # les sommets, dans l'ordre où les triangles les appellent
        rang = np.zeros(len(A["POSITION"]), np.int64)
        rang[ordre] = np.arange(len(ordre))
        A = {cle: x[ordre] for cle, x in A.items()}
        w = np.floor(A["WEIGHTS_0"] * 255 + .5)
        w[np.arange(len(w)), w.argmax(1)] += 255 - w.sum(1)  # la somme reste exacte
        uv = np.rint(A["TEXCOORD_0"] / PAS_UV)
        assert np.abs(uv).max() < 32767 and A["TEXCOORD_1"].min() > -1e-4 and A["TEXCOORD_1"].max() < 1.0001, "uv hors de portée"
        E = lambda x, t: np.rint(x).astype(t)
        p["attributes"] = {
            "POSITION": ecrire(A["POSITION"], "VEC3", 34962, bornes=True), "NORMAL": ecrire(E(A["NORMAL"] * 127, "i1"), "VEC3", 34962, True),
            "TEXCOORD_0": ecrire(E(uv, "<i2"), "VEC2", 34962), "TEXCOORD_1": ecrire(E(np.clip(A["TEXCOORD_1"], 0, 1) * 65535, "<u2"), "VEC2", 34962, True),
            "TEXCOORD_2": ecrire(E(A["TEXCOORD_2"], "<u2"), "VEC2", 34962), "COLOR_0": ecrire(E(A["COLOR_0"] * 255, "u1"), "VEC4", 34962, True),
            "JOINTS_0": ecrire(E(A["JOINTS_0"], "u1"), "VEC4", 34962), "WEIGHTS_0": ecrire(E(w, "u1"), "VEC4", 34962, True)}
        p["indices"] = ecrire(rang[index].astype("<u2").reshape(-1, 1), "SCALAR", 34963)
    for s in g.get("skins", []):
        s["inverseBindMatrices"] = ecrire(lire(s["inverseBindMatrices"]), "MAT4")
    faits = {}
    for a in g.get("animations", []):
        # seul le bassin se déplace ; les autres os ne font que tourner
        canaux = [c for c in a["channels"] if c["target"]["path"] == "rotation" or (c["target"]["path"] == "translation" and g["nodes"][c["target"]["node"]]["name"] == "bassin")]
        neufs = []
        for c in canaux:
            s = a["samplers"][c["sampler"]]
            t, x = lire(s["input"]), lire(s["output"])
            if len(t) > LENT:
                garde = sorted({*range(0, len(t), 2), len(t) - 1})
                t, x = t[garde], x[garde]
            cle = t.tobytes()
            if cle not in faits:
                faits[cle] = ecrire(t, "SCALAR", bornes=True)
            tour = c["target"]["path"] == "rotation"
            neufs.append({"input": faits[cle], "interpolation": s.get("interpolation", "LINEAR"),
                          "output": ecrire(np.rint(np.clip(x, -1, 1) * 32767).astype("<i2"), "VEC4", norme=True) if tour else ecrire(x, "VEC3")})
            c["sampler"] = len(neufs) - 1
        a["channels"], a["samplers"] = canaux, neufs
    g["accessors"], g["bufferViews"], g["buffers"] = acces, vues, [{"byteLength": taille}]
    g["extensionsUsed"] = g["extensionsRequired"] = ["KHR_mesh_quantization"]
    g["scenes"][0]["extras"] = {**g["scenes"][0].get("extras", {}), "pasUv": PAS_UV}
    tete = json.dumps(g, ensure_ascii=False, separators=(",", ":")).encode()
    tete += b" " * (-len(tete) % 4)
    corps = b"".join(morceaux)
    with open(chemin, "wb") as f:
        f.write(struct.pack("<4sII", b"glTF", 2, 28 + len(tete) + len(corps)) + struct.pack("<I4s", len(tete), b"JSON") + tete + struct.pack("<I4s", len(corps), b"BIN\0") + corps)
