from flask import Flask, request, jsonify, send_from_directory
from flask_cors import CORS
import sqlite3
import os
import base64
import traceback

app = Flask(__name__, static_folder='frontend/public')
CORS(app)

# Use absolute path for database
BASE_DIR = os.path.dirname(os.path.abspath(__file__))
DATABASE = os.path.join(BASE_DIR, 'database', 'shop.db')

def get_db_connection():
    # timeout=20 and WAL mode help prevent "database is locked" errors
    conn = sqlite3.connect(DATABASE, check_same_thread=False, timeout=20)
    conn.row_factory = sqlite3.Row
    conn.execute('PRAGMA journal_mode=WAL')
    return conn

def row_to_dict(row):
    d = dict(row)
    if 'image_data' in d and d['image_data']:
        try:
            d['image_data'] = base64.b64encode(d['image_data']).decode('utf-8')
        except Exception:
            d['image_data'] = None
    return d

# --- API Routes ---

@app.route('/api/products/<table_name>', methods=['GET'])
def get_products(table_name):
    valid_tables = ['woman_PREMIUM', 'women_casual', 'man_PREMIUM', 'men_casual', 'kid_PREMIUM', 'kid_casual']
    if table_name not in valid_tables:
        return jsonify({"error": "Invalid table"}), 400
    
    conn = None
    try:
        conn = get_db_connection()
        products = conn.execute(f'SELECT * FROM {table_name}').fetchall()
        return jsonify([row_to_dict(p) for p in products])
    except Exception as e:
        return jsonify({"error": str(e)}), 500
    finally:
        if conn: conn.close()

@app.route('/api/products/<table_name>', methods=['POST'])
def add_product(table_name):
    valid_tables = ['woman_PREMIUM', 'women_casual', 'man_PREMIUM', 'men_casual', 'kid_PREMIUM', 'kid_casual']
    if table_name not in valid_tables:
        return jsonify({"error": "Invalid table"}), 400
    
    conn = None
    try:
        data = request.json
        name = data.get('name')
        if not name:
            return jsonify({"error": "Name is required"}), 400
            
        description = data.get('description', '')
        price = data.get('price', 0)
        stock_quantity = data.get('stock_quantity', 0)
        image_b64 = data.get('image_data')
        
        image_blob = None
        if image_b64:
            if ',' in image_b64:
                image_b64 = image_b64.split(',')[1]
            image_blob = base64.b64decode(image_b64)

        conn = get_db_connection()
        cursor = conn.cursor()
        cursor.execute(f'''
            INSERT INTO {table_name} (name, description, price, stock_quantity, image_data)
            VALUES (?, ?, ?, ?, ?)
        ''', (name, description, price, stock_quantity, image_blob))
        conn.commit()
        new_id = cursor.lastrowid
        return jsonify({"id": new_id, "message": "Product added successfully"}), 201
    except Exception as e:
        return jsonify({"error": str(e)}), 500
    finally:
        if conn: conn.close()

@app.route('/api/products/<table_name>/<int:product_id>', methods=['PUT'])
def update_product(table_name, product_id):
    valid_tables = ['woman_PREMIUM', 'women_casual', 'man_PREMIUM', 'men_casual', 'kid_PREMIUM', 'kid_casual']
    if table_name not in valid_tables:
        return jsonify({"error": "Invalid table"}), 400
    
    conn = None
    try:
        data = request.json
        name = data.get('name')
        description = data.get('description', '')
        price = data.get('price', 0)
        stock_quantity = data.get('stock_quantity', 0)
        image_b64 = data.get('image_data')
        
        conn = get_db_connection()
        cursor = conn.cursor()
        
        if image_b64:
            if ',' in image_b64:
                image_b64 = image_b64.split(',')[1]
            image_blob = base64.b64decode(image_b64)
            cursor.execute(f'''
                UPDATE {table_name} SET name=?, description=?, price=?, stock_quantity=?, image_data=?
                WHERE id=?
            ''', (name, description, price, stock_quantity, image_blob, product_id))
        else:
            cursor.execute(f'''
                UPDATE {table_name} SET name=?, description=?, price=?, stock_quantity=?
                WHERE id=?
            ''', (name, description, price, stock_quantity, product_id))
            
        conn.commit()
        return jsonify({"message": "Product updated successfully"})
    except Exception as e:
        return jsonify({"error": str(e)}), 500
    finally:
        if conn: conn.close()

@app.route('/api/products/<table_name>/<int:product_id>', methods=['DELETE'])
def delete_product(table_name, product_id):
    valid_tables = ['woman_PREMIUM', 'women_casual', 'man_PREMIUM', 'men_casual', 'kid_PREMIUM', 'kid_casual']
    if table_name not in valid_tables:
        return jsonify({"error": "Invalid table"}), 400
    
    conn = None
    try:
        conn = get_db_connection()
        conn.execute(f'DELETE FROM {table_name} WHERE id=?', (product_id,))
        conn.commit()
        return jsonify({"message": "Product deleted successfully"})
    except Exception as e:
        return jsonify({"error": str(e)}), 500
    finally:
        if conn: conn.close()

@app.route('/api/orders', methods=['GET'])
def get_orders():
    conn = None
    try:
        conn = get_db_connection()
        orders = conn.execute('SELECT * FROM orders').fetchall()
        return jsonify([dict(row) for row in orders])
    except Exception as e:
        return jsonify({"error": str(e)}), 500
    finally:
        if conn: conn.close()

@app.route('/api/inventory', methods=['GET'])
def get_inventory():
    valid_tables = ['woman_PREMIUM', 'women_casual', 'man_PREMIUM', 'men_casual', 'kid_PREMIUM', 'kid_casual']
    inventory = []
    conn = None
    try:
        conn = get_db_connection()
        for table in valid_tables:
            products = conn.execute(f'SELECT id, name, stock_quantity FROM {table}').fetchall()
            for p in products:
                item = dict(p)
                item['table'] = table
                item['min_stock_level'] = 5
                inventory.append(item)
        return jsonify(inventory)
    except Exception as e:
        return jsonify({"error": str(e)}), 500
    finally:
        if conn: conn.close()

# --- Frontend Serving ---

@app.route('/')
def index():
    return send_from_directory(app.static_folder, 'index.html')

@app.route('/<path:path>')
def static_files(path):
    return send_from_directory(app.static_folder, path)

if __name__ == '__main__':
    app.run(host='0.0.0.0', port=5000, debug=True)
