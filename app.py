from flask import Flask, render_template, jsonify
from data.company import get_info, get_holders
from data.supply_chain import get_supply_chain, get_peers
from data.relationships import get_relationships

app = Flask(__name__)


@app.route("/")
def index():
    return render_template("index.html")


@app.route("/api/company/<symbol>")
def api_company(symbol):
    try:
        info = get_info(symbol)
        return jsonify(info)
    except Exception as e:
        return jsonify({"error": str(e)}), 404


@app.route("/api/splc/<symbol>")
def api_splc(symbol):
    try:
        sc = get_supply_chain(symbol)
        info = get_info(symbol)
        sc["company"] = info
        return jsonify(sc)
    except Exception as e:
        return jsonify({"error": str(e)}), 500


@app.route("/api/rels/<symbol>")
def api_rels(symbol):
    try:
        rels = get_relationships(symbol)
        info = get_info(symbol)
        rels["company"] = info
        return jsonify(rels)
    except Exception as e:
        return jsonify({"error": str(e)}), 500


@app.route("/api/peers/<symbol>")
def api_peers(symbol):
    try:
        peers = get_peers(symbol)
        return jsonify({"symbol": symbol.upper(), "peers": peers})
    except Exception as e:
        return jsonify({"error": str(e)}), 500


if __name__ == "__main__":
    app.run(debug=True, port=5000)
