# Réécrit le fichier d'une goule en plus petit, sans rien qui se voie : nombres entiers au lieu de décimaux (extension KHR_mesh_quantization,
# lue telle quelle par GLTFLoader), sommets rangés dans l'ordre où ils servent, mouvements lents gardés à quinze images par seconde, et les
# pistes qui ne bougent rien ôtées ; puis codé par Meshopt (extension EXT_meshopt_compression, que three sait lire), un tiers de moins à
# télécharger. Les positions restent en mètres. Appelé par goules.py ; sur un fichier déjà tassé et codé, ne change plus rien.
import ctypes, json, os, struct, sys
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
        return coder(chemin)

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
        if np.abs(uv).max() >= 32767:  # un grand corps dépasse quatre mètres de matière : recentrée, elle est la même
            uv -= np.rint((uv.min(0) + uv.max(0)) / 2)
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
    poser(chemin, g, b"".join(morceaux))
    coder(chemin)


def poser(chemin, g, corps):
    tete = json.dumps(g, ensure_ascii=False, separators=(",", ":")).encode()
    tete += b" " * (-len(tete) % 4)
    corps += b"\0" * (-len(corps) % 4)
    with open(chemin, "wb") as f:
        f.write(struct.pack("<4sII", b"glTF", 2, 28 + len(tete) + len(corps)) + struct.pack("<I4s", len(tete), b"JSON") + tete + struct.pack("<I4s", len(corps), b"BIN\0") + corps)


def coder(chemin):
    """Range les triangles et les sommets d'un fichier tassé pour que Meshopt les code court, et les code. Rien ne se perd : les positions
    gardent leur grille de 1/8192 m, le reste est rendu à l'octet près."""
    octets = open(chemin, "rb").read()
    n = struct.unpack_from("<I", octets, 12)[0]
    g, bin_ = json.loads(octets[20:20 + n]), octets[28 + n:]
    if "EXT_meshopt_compression" in g["extensionsUsed"]:
        return
    dll = ctypes.CDLL(os.path.join(os.path.dirname(sys.executable) if "bpy" not in sys.modules else os.path.dirname(sys.modules["bpy"].app.binary_path), "blender.shared", "meshoptimizer.dll"))
    Z, P = ctypes.c_size_t, ctypes.c_void_p
    for nom, rendu, prend in (("meshopt_encodeVertexBufferBound", Z, [Z, Z]), ("meshopt_encodeVertexBuffer", Z, [P, Z, P, Z, Z]), ("meshopt_encodeIndexBufferBound", Z, [Z, Z]),
                              ("meshopt_encodeIndexBuffer", Z, [P, Z, P, Z]), ("meshopt_encodeVertexVersion", None, [ctypes.c_int]), ("meshopt_encodeIndexVersion", None, [ctypes.c_int]),
                              ("meshopt_optimizeVertexCacheStrip", None, [P, P, Z, Z]), ("meshopt_encodeFilterExp", None, [P, Z, Z, ctypes.c_int, P, ctypes.c_int])):
        getattr(dll, nom).restype, getattr(dll, nom).argtypes = rendu, prend
    dll.meshopt_encodeVertexVersion(0)  # les versions que l'extension prévoit
    dll.meshopt_encodeIndexVersion(1)
    ptr = lambda x: x.ctypes.data_as(P)
    contenu = {}  # par vue : ses octets, rangés

    def vue(i):
        v = g["bufferViews"][g["accessors"][i]["bufferView"]]
        return np.frombuffer(bin_, "u1", v["byteLength"], v["byteOffset"])

    for p in [p for m in g["meshes"] for p in m["primitives"]]:
        index = vue(p["indices"]).view("<u2")[:g["accessors"][p["indices"]]["count"]].astype("<u4")
        nb = g["accessors"][p["attributes"]["POSITION"]]["count"]
        range_ = np.zeros_like(index)
        dll.meshopt_optimizeVertexCacheStrip(ptr(range_), ptr(index), len(index), nb)
        _, premier = np.unique(range_, return_index=True)
        ordre = range_[np.sort(premier)]
        assert len(ordre) == nb, "un sommet ne sert à rien"
        rang = np.zeros(nb, "<u4")
        rang[ordre] = np.arange(nb)
        contenu[g["accessors"][p["indices"]]["bufferView"]] = rang[range_]
        for i in p["attributes"].values():
            contenu[g["accessors"][i]["bufferView"]] = np.ascontiguousarray(vue(i).reshape(nb, -1)[ordre])

    morceaux, taille, etendu = [], 0, 0
    for k, v in enumerate(g["bufferViews"]):
        (a,) = [a for a in g["accessors"] if a["bufferView"] == k]
        nb = a["count"]
        if v.get("target") == 34963:
            x, large, mode = contenu[k], 2, "TRIANGLES"
            place = np.zeros(dll.meshopt_encodeIndexBufferBound(nb, int(x.max()) + 1), "u1")
            long_ = dll.meshopt_encodeIndexBuffer(ptr(place), len(place), ptr(x), nb)
        else:
            large, mode, filtre = v.get("byteStride", TAILLES[a["type"]] * np.dtype(GENRES[a["componentType"]]).itemsize), "ATTRIBUTES", None
            x = contenu.get(k)
            x = np.array(np.frombuffer(bin_, "u1", nb * large, v["byteOffset"]).reshape(nb, large) if x is None else x)
            if v.get("target") and a["componentType"] == 5126:  # les positions : des décimaux, codés comme des entiers sur leur grille
                m = x.view("<f4").reshape(nb, -1).copy()
                x = np.zeros((nb, large // 4), "<u4")
                dll.meshopt_encodeFilterExp(ptr(x), nb, large, 16, ptr(m), 2)
                v_ = x.view("<i4")
                relu = np.ldexp((np.left_shift(v_, 8) >> 8).astype(float), v_ >> 24)
                assert np.abs(relu - m).max() < 1 / 16384, "positions abîmées"
                filtre = "EXPONENTIAL"
            place = np.zeros(dll.meshopt_encodeVertexBufferBound(nb, large), "u1")
            long_ = dll.meshopt_encodeVertexBuffer(ptr(place), len(place), ptr(x), nb, large)
        assert long_, "codage impossible"
        o = place[:long_].tobytes()
        o += b"\0" * (-len(o) % 4)
        v.update(buffer=1, byteOffset=etendu, byteLength=nb * large, extensions={"EXT_meshopt_compression": {
            "buffer": 0, "byteOffset": taille, "byteLength": long_, "byteStride": large, "count": nb, "mode": mode, **({"filter": filtre} if mode == "ATTRIBUTES" and filtre else {})}})
        morceaux.append(o)
        taille += len(o)
        etendu += nb * large + -(nb * large) % 4
    g["buffers"] = [{"byteLength": taille}, {"byteLength": etendu, "extensions": {"EXT_meshopt_compression": {"fallback": True}}}]
    g["extensionsUsed"] = g["extensionsRequired"] = ["KHR_mesh_quantization", "EXT_meshopt_compression"]
    poser(chemin, g, b"".join(morceaux))
