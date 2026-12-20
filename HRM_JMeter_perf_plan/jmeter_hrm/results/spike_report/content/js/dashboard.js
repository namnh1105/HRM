/*
   Licensed to the Apache Software Foundation (ASF) under one or more
   contributor license agreements.  See the NOTICE file distributed with
   this work for additional information regarding copyright ownership.
   The ASF licenses this file to You under the Apache License, Version 2.0
   (the "License"); you may not use this file except in compliance with
   the License.  You may obtain a copy of the License at

       http://www.apache.org/licenses/LICENSE-2.0

   Unless required by applicable law or agreed to in writing, software
   distributed under the License is distributed on an "AS IS" BASIS,
   WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
   See the License for the specific language governing permissions and
   limitations under the License.
*/
var showControllersOnly = false;
var seriesFilter = "";
var filtersOnlySampleSeries = true;

/*
 * Add header in statistics table to group metrics by category
 * format
 *
 */
function summaryTableHeader(header) {
    var newRow = header.insertRow(-1);
    newRow.className = "tablesorter-no-sort";
    var cell = document.createElement('th');
    cell.setAttribute("data-sorter", false);
    cell.colSpan = 1;
    cell.innerHTML = "Requests";
    newRow.appendChild(cell);

    cell = document.createElement('th');
    cell.setAttribute("data-sorter", false);
    cell.colSpan = 3;
    cell.innerHTML = "Executions";
    newRow.appendChild(cell);

    cell = document.createElement('th');
    cell.setAttribute("data-sorter", false);
    cell.colSpan = 7;
    cell.innerHTML = "Response Times (ms)";
    newRow.appendChild(cell);

    cell = document.createElement('th');
    cell.setAttribute("data-sorter", false);
    cell.colSpan = 1;
    cell.innerHTML = "Throughput";
    newRow.appendChild(cell);

    cell = document.createElement('th');
    cell.setAttribute("data-sorter", false);
    cell.colSpan = 2;
    cell.innerHTML = "Network (KB/sec)";
    newRow.appendChild(cell);
}

/*
 * Populates the table identified by id parameter with the specified data and
 * format
 *
 */
function createTable(table, info, formatter, defaultSorts, seriesIndex, headerCreator) {
    var tableRef = table[0];

    // Create header and populate it with data.titles array
    var header = tableRef.createTHead();

    // Call callback is available
    if(headerCreator) {
        headerCreator(header);
    }

    var newRow = header.insertRow(-1);
    for (var index = 0; index < info.titles.length; index++) {
        var cell = document.createElement('th');
        cell.innerHTML = info.titles[index];
        newRow.appendChild(cell);
    }

    var tBody;

    // Create overall body if defined
    if(info.overall){
        tBody = document.createElement('tbody');
        tBody.className = "tablesorter-no-sort";
        tableRef.appendChild(tBody);
        var newRow = tBody.insertRow(-1);
        var data = info.overall.data;
        for(var index=0;index < data.length; index++){
            var cell = newRow.insertCell(-1);
            cell.innerHTML = formatter ? formatter(index, data[index]): data[index];
        }
    }

    // Create regular body
    tBody = document.createElement('tbody');
    tableRef.appendChild(tBody);

    var regexp;
    if(seriesFilter) {
        regexp = new RegExp(seriesFilter, 'i');
    }
    // Populate body with data.items array
    for(var index=0; index < info.items.length; index++){
        var item = info.items[index];
        if((!regexp || filtersOnlySampleSeries && !info.supportsControllersDiscrimination || regexp.test(item.data[seriesIndex]))
                &&
                (!showControllersOnly || !info.supportsControllersDiscrimination || item.isController)){
            if(item.data.length > 0) {
                var newRow = tBody.insertRow(-1);
                for(var col=0; col < item.data.length; col++){
                    var cell = newRow.insertCell(-1);
                    cell.innerHTML = formatter ? formatter(col, item.data[col]) : item.data[col];
                }
            }
        }
    }

    // Add support of columns sort
    table.tablesorter({sortList : defaultSorts});
}

$(document).ready(function() {

    // Customize table sorter default options
    $.extend( $.tablesorter.defaults, {
        theme: 'blue',
        cssInfoBlock: "tablesorter-no-sort",
        widthFixed: true,
        widgets: ['zebra']
    });

    var data = {"OkPercent": 99.96318114874816, "KoPercent": 0.036818851251840944};
    var dataset = [
        {
            "label" : "FAIL",
            "data" : data.KoPercent,
            "color" : "#FF6347"
        },
        {
            "label" : "PASS",
            "data" : data.OkPercent,
            "color" : "#9ACD32"
        }];
    $.plot($("#flot-requests-summary"), dataset, {
        series : {
            pie : {
                show : true,
                radius : 1,
                label : {
                    show : true,
                    radius : 3 / 4,
                    formatter : function(label, series) {
                        return '<div style="font-size:8pt;text-align:center;padding:2px;color:white;">'
                            + label
                            + '<br/>'
                            + Math.round10(series.percent, -2)
                            + '%</div>';
                    },
                    background : {
                        opacity : 0.5,
                        color : '#000'
                    }
                }
            }
        },
        legend : {
            show : true
        }
    });

    // Creates APDEX table
    createTable($("#apdexTable"), {"supportsControllersDiscrimination": true, "overall": {"data": [0.8643225331369662, 500, 1500, "Total"], "isController": false}, "titles": ["Apdex", "T (Toleration threshold)", "F (Frustration threshold)", "Label"], "items": [{"data": [0.878566066066066, 500, 1500, "PAY.1 GET /payrolls/me"], "isController": false}, {"data": [0.8893327067669173, 500, 1500, "SEARCH.1 GET /employees/search"], "isController": false}, {"data": [0.888996138996139, 500, 1500, "PAY.2 GET /employees/me"], "isController": false}, {"data": [0.8871866295264624, 500, 1500, "REPORT.3 GET /employees/stats"], "isController": false}, {"data": [0.8834303320780554, 500, 1500, "LSUB.1 POST /leave-requests"], "isController": false}, {"data": [0.8957219251336899, 500, 1500, "REPORT.1 GET /payrolls/month/{m}/year/{y}"], "isController": false}, {"data": [0.8835259038389862, 500, 1500, "ATT.1 GET /attendances/me/today"], "isController": false}, {"data": [0.8947858472998138, 500, 1500, "LOGIN.2 GET /employees/me"], "isController": false}, {"data": [0.7387387387387387, 500, 1500, "LOGIN.1 POST /auth/login"], "isController": false}, {"data": [0.9054794520547945, 500, 1500, "REPORT.2 GET /attendances/stats"], "isController": false}, {"data": [0.8869918699186992, 500, 1500, "LAPP.2 PUT /leave-requests/{id}/approve"], "isController": false}, {"data": [0.7968503937007874, 500, 1500, "LAPP.1 GET /leave-requests/pending"], "isController": false}, {"data": [0.8888036809815951, 500, 1500, "ATT.2 GET /attendances/me/history"], "isController": false}, {"data": [0.5264705882352941, 500, 1500, "SETUP.1 POST /auth/login (1 lan/VU)"], "isController": false}]}, function(index, item){
        switch(index){
            case 0:
                item = item.toFixed(3);
                break;
            case 1:
            case 2:
                item = formatDuration(item);
                break;
        }
        return item;
    }, [[0, 0]], 3);

    // Create statistics table
    createTable($("#statisticsTable"), {"supportsControllersDiscrimination": true, "overall": {"data": ["Total", 21728, 8, 0.036818851251840944, 488.577779823273, 66, 8777, 153.0, 1431.9000000000015, 2680.0, 5099.980000000003, 36.522434873815385, 50.761471606256784, 31.17767401388333], "isController": false}, "titles": ["Label", "#Samples", "FAIL", "Error %", "Average", "Min", "Max", "Median", "90th pct", "95th pct", "99th pct", "Transactions/s", "Received", "Sent"], "items": [{"data": ["PAY.1 GET /payrolls/me", 2664, 0, 0.0, 455.83333333333405, 67, 6992, 124.0, 1311.0, 2622.75, 5037.099999999999, 4.543330479539664, 2.5777976327014054, 2.706476164569526], "isController": false}, {"data": ["SEARCH.1 GET /employees/search", 2128, 0, 0.0, 464.7730263157886, 71, 8233, 139.0, 1096.6000000000008, 2721.6999999999994, 5098.39, 3.65469330974728, 3.701511755278954, 6.856362183133968], "isController": false}, {"data": ["PAY.2 GET /employees/me", 2590, 0, 0.0, 444.5328185328178, 66, 8320, 122.0, 1037.6000000000004, 2640.5999999999985, 5201.250000000018, 4.455860316520919, 3.8422941169955807, 2.6587213412053536], "isController": false}, {"data": ["REPORT.3 GET /employees/stats", 359, 0, 0.0, 455.7465181058503, 72, 7706, 141.0, 1201.0, 2500.0, 5438.199999999996, 0.6283023061669885, 0.42152190810509976, 1.1608866828788498], "isController": false}, {"data": ["LSUB.1 POST /leave-requests", 2921, 0, 0.0, 474.328996918864, 71, 7784, 144.0, 1203.800000000001, 2686.4000000000005, 5115.940000000004, 5.015952824972267, 4.401763965590667, 3.652330200187347], "isController": false}, {"data": ["REPORT.1 GET /payrolls/month/{m}/year/{y}", 374, 0, 0.0, 371.42780748663097, 68, 4992, 127.0, 1007.0, 2126.75, 3885.75, 0.6412641476759319, 0.6019603966878879, 1.1918816859074488], "isController": false}, {"data": ["ATT.1 GET /attendances/me/today", 2683, 0, 0.0, 454.6712635109954, 66, 8161, 128.0, 1154.5999999999995, 2715.0, 5171.199999999997, 4.578662375272835, 2.55312083762814, 2.767765635052621], "isController": false}, {"data": ["LOGIN.2 GET /employees/me", 1611, 0, 0.0, 398.27188081936686, 66, 7121, 115.0, 1076.7999999999986, 2411.7999999999975, 4485.359999999994, 2.775853691316799, 2.388529769458545, 1.6562955130806292], "isController": false}, {"data": ["LOGIN.1 POST /auth/login", 1665, 0, 0.0, 643.5693693693684, 143, 5599, 421.0, 1336.0000000000005, 1946.999999999991, 3282.3599999999997, 2.8228041889396938, 5.135942021890719, 0.7387807838240604], "isController": false}, {"data": ["REPORT.2 GET /attendances/stats", 365, 0, 0.0, 431.6246575342464, 68, 6261, 132.0, 768.600000000001, 2324.099999999998, 5822.239999999995, 0.6277172417588466, 0.41929550133110455, 1.161031695206304], "isController": false}, {"data": ["LAPP.2 PUT /leave-requests/{id}/approve", 615, 8, 1.3008130081300813, 457.7154471544712, 74, 6334, 148.0, 809.8, 2662.5999999999985, 5850.960000000004, 1.0670784606308776, 1.1819754425556095, 2.0823432267628483], "isController": false}, {"data": ["LAPP.1 GET /leave-requests/pending", 635, 0, 0.0, 696.5275590551176, 183, 7896, 388.0, 1422.799999999999, 2838.199999999997, 5319.599999999998, 1.0849211339219813, 19.580735845089492, 2.0318144846795465], "isController": false}, {"data": ["ATT.2 GET /attendances/me/history", 2608, 0, 0.0, 448.4712423312878, 67, 8777, 133.0, 1035.3999999999996, 2512.999999999978, 5307.369999999999, 4.531270632223451, 2.8541694900235597, 2.9913466283037615], "isController": false}, {"data": ["SETUP.1 POST /auth/login (1 lan/VU)", 510, 0, 0.0, 1155.0411764705873, 251, 5006, 984.0, 2379.3, 2811.85, 3811.23, 1.8516635926630554, 4.370577054166606, 0.48416833301262036], "isController": false}]}, function(index, item){
        switch(index){
            // Errors pct
            case 3:
                item = item.toFixed(2) + '%';
                break;
            // Mean
            case 4:
            // Mean
            case 7:
            // Median
            case 8:
            // Percentile 1
            case 9:
            // Percentile 2
            case 10:
            // Percentile 3
            case 11:
            // Throughput
            case 12:
            // Kbytes/s
            case 13:
            // Sent Kbytes/s
                item = item.toFixed(2);
                break;
        }
        return item;
    }, [[0, 0]], 0, summaryTableHeader);

    // Create error table
    createTable($("#errorsTable"), {"supportsControllersDiscrimination": false, "titles": ["Type of error", "Number of errors", "% in errors", "% in all samples"], "items": [{"data": ["400", 8, 100.0, 0.036818851251840944], "isController": false}]}, function(index, item){
        switch(index){
            case 2:
            case 3:
                item = item.toFixed(2) + '%';
                break;
        }
        return item;
    }, [[1, 1]]);

        // Create top5 errors by sampler
    createTable($("#top5ErrorsBySamplerTable"), {"supportsControllersDiscrimination": false, "overall": {"data": ["Total", 21728, 8, "400", 8, "", "", "", "", "", "", "", ""], "isController": false}, "titles": ["Sample", "#Samples", "#Errors", "Error", "#Errors", "Error", "#Errors", "Error", "#Errors", "Error", "#Errors", "Error", "#Errors"], "items": [{"data": [], "isController": false}, {"data": [], "isController": false}, {"data": [], "isController": false}, {"data": [], "isController": false}, {"data": [], "isController": false}, {"data": [], "isController": false}, {"data": [], "isController": false}, {"data": [], "isController": false}, {"data": [], "isController": false}, {"data": [], "isController": false}, {"data": ["LAPP.2 PUT /leave-requests/{id}/approve", 615, 8, "400", 8, "", "", "", "", "", "", "", ""], "isController": false}, {"data": [], "isController": false}, {"data": [], "isController": false}, {"data": [], "isController": false}]}, function(index, item){
        return item;
    }, [[0, 0]], 0);

});
