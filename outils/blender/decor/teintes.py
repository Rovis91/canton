# Les teintes du décor et des armes, tirées de la planche du porteur (docs/DIRECTION_E3.html, partie 02) et des photos de Canton
# (docs/recherche/objets-epoque-canton.md). None : la matière garde sa couleur. L'orange est réservé au panier, aux kits et aux dangers.
TEINTES = {
    'peinture': '#D0D0B8',                                  # l'enduit d'une façade : la pose y met la teinte du bâtiment
    'brut': None, 'ivoire': '#D0D0B8', 'jade': '#587A6B', 'ocre': '#B79E74', 'charbon': '#39433F', 'rouille': '#7D4A36', 'acier': '#8E9693',
    'brun': '#6B5A47', 'vert': None, 'herbe': '#7F8A4C', 'orange': '#E2671F', 'corde': '#C9B383', 'neuf': '#D9BF86', 'pourri': '#6E6A52',
    'ciment': '#9BA39B', 'laque': '#6B3B2E', 'bambou': '#9A8A5C', 'bambou-vif': '#7F9450', 'terre': '#7A5638', 'argile': '#7F604C',
    'verre-bleu': '#41626F', 'verre-vert': '#4C6E56', 'verre-jaune': '#8F7D48', 'verre-rouge': '#6E382F',
    'cuivre': '#8A5A3C', 'vert-de-gris': '#5E8F7E', 'email': '#D3D5C8', 'laiton': '#8C7440', 'bleui': '#2C3236', 'noyer': '#553A27', 'cuir': '#5B3B28',
    'papier': '#B3A588', 'indigo': '#3B4A5C', 'drap': '#5F6858', 'porcelaine': '#C6CEC6', 'kaki': '#6A6B4C',
}
NOMS_TEINTES = list(TEINTES)


def lineaire(h):
    c = lambda v: v / 12.92 if v <= 0.04045 else ((v + 0.055) / 1.055) ** 2.4
    return tuple(c(int(h[i:i + 2], 16) / 255) for i in (1, 3, 5))
