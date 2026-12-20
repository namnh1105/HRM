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

    var data = {"OkPercent": 99.75254806688557, "KoPercent": 0.2474519331144305};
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
    createTable($("#apdexTable"), {"supportsControllersDiscrimination": true, "overall": {"data": [0.5709401749957295, 500, 1500, "Total"], "isController": false}, "titles": ["Apdex", "T (Toleration threshold)", "F (Frustration threshold)", "Label"], "items": [{"data": [0.5600727429350817, 500, 1500, "SEARCH.1 GET /employees/search"], "isController": false}, {"data": [0.5741733094320912, 500, 1500, "PAY.1 GET /payrolls/me"], "isController": false}, {"data": [0.5774836208049204, 500, 1500, "PAY.2 GET /employees/me"], "isController": false}, {"data": [0.5655278633436013, 500, 1500, "REPORT.3 GET /employees/stats"], "isController": false}, {"data": [0.5630279457875709, 500, 1500, "LSUB.1 POST /leave-requests"], "isController": false}, {"data": [0.6456764295676429, 500, 1500, "REPORT.1 GET /payrolls/month/{m}/year/{y}"], "isController": false}, {"data": [0.5778966845980695, 500, 1500, "ATT.1 GET /attendances/me/today"], "isController": false}, {"data": [0.6832248824683209, 500, 1500, "LOGIN.2 GET /employees/me"], "isController": false}, {"data": [0.49195002175669794, 500, 1500, "LOGIN.1 POST /auth/login"], "isController": false}, {"data": [0.5820645341528147, 500, 1500, "REPORT.2 GET /attendances/stats"], "isController": false}, {"data": [0.5486689861639291, 500, 1500, "LAPP.2 PUT /leave-requests/{id}/approve"], "isController": false}, {"data": [0.4932252601016211, 500, 1500, "LAPP.1 GET /leave-requests/pending"], "isController": false}, {"data": [0.5639511551911942, 500, 1500, "ATT.2 GET /attendances/me/history"], "isController": false}, {"data": [0.5723787167449139, 500, 1500, "SETUP.1 POST /auth/login (1 lan/VU)"], "isController": false}]}, function(index, item){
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
    createTable($("#statisticsTable"), {"supportsControllersDiscrimination": true, "overall": {"data": ["Total", 421496, 1043, 0.2474519331144305, 997.5866058040873, 0, 8072, 1184.0, 2826.0, 3430.9500000000007, 4799.950000000008, 87.89421398263201, 119.71017703481988, 75.85617384090881], "isController": false}, "titles": ["Label", "#Samples", "FAIL", "Error %", "Average", "Min", "Max", "Median", "90th pct", "95th pct", "99th pct", "Transactions/s", "Received", "Sent"], "items": [{"data": ["SEARCH.1 GET /employees/search", 41791, 244, 0.5838577684190376, 1030.4286808164536, 0, 8042, 1060.5, 2728.0, 3282.0, 4399.990000000002, 8.72404273196495, 8.816020931512998, 16.28107969416219], "isController": false}, {"data": ["PAY.1 GET /payrolls/me", 52438, 66, 0.12586292383386094, 1006.4368206262676, 0, 7436, 988.5, 2647.0, 3173.0, 4281.980000000003, 10.955631135486673, 6.236686554103223, 6.518089507096883], "isController": false}, {"data": ["PAY.2 GET /employees/me", 52353, 71, 0.13561782514851106, 996.7747789047438, 0, 7638, 989.0, 2627.0, 3157.9500000000007, 4188.94000000001, 10.952861043460178, 9.46243288651551, 6.526486605507457], "isController": false}, {"data": ["REPORT.3 GET /employees/stats", 7142, 16, 0.22402688322598713, 1016.9145897507706, 1, 7631, 743.5, 2375.3999999999996, 2914.0, 4033.5699999999997, 1.4950471069624356, 1.0076171869684938, 2.7561447624053637], "isController": false}, {"data": ["LSUB.1 POST /leave-requests", 58363, 79, 0.1353597313366345, 1032.0338570669844, 0, 7620, 1020.0, 2687.0, 3222.9500000000007, 4338.980000000003, 12.200416874926443, 10.72555648214171, 8.871411832021792], "isController": false}, {"data": ["REPORT.1 GET /payrolls/month/{m}/year/{y}", 7170, 5, 0.0697350069735007, 806.9079497907953, 7, 6060, 569.0, 1883.800000000001, 2367.3499999999995, 3354.87, 1.4969612938422279, 1.4086348115556433, 2.780375699312671], "isController": false}, {"data": ["ATT.1 GET /attendances/me/today", 52422, 74, 0.14116210751211322, 996.9646522452389, 0, 7223, 987.0, 2634.0, 3183.9500000000007, 4278.890000000018, 10.958692198344343, 6.133704831024228, 6.615092614610335], "isController": false}, {"data": ["LOGIN.2 GET /employees/me", 32119, 82, 0.25530060089043866, 716.2915096983069, 0, 5813, 693.0, 1928.0, 2361.0, 3230.980000000003, 6.711893251662457, 5.78982854321992, 3.9966911678467523], "isController": false}, {"data": ["LOGIN.1 POST /auth/login", 32174, 46, 0.14297258656057688, 1059.1889103002352, 1, 5417, 1113.0, 1877.9000000000015, 2199.0, 2927.930000000011, 6.711144809834558, 12.220213407153876, 1.7539212138215292], "isController": false}, {"data": ["REPORT.2 GET /attendances/stats", 7159, 6, 0.08381058807095963, 989.802905433718, 0, 6970, 697.0, 2344.0, 2909.0, 4078.399999999994, 1.497091451814839, 1.0017318713444483, 2.7667136405075428], "isController": false}, {"data": ["LAPP.2 PUT /leave-requests/{id}/approve", 12359, 267, 2.1603689618901205, 1037.6329800145645, 0, 7720, 760.0, 2416.0, 3001.0, 3972.5999999999985, 2.5872774363616418, 2.864847002676039, 5.034820070361428], "isController": false}, {"data": ["LAPP.1 GET /leave-requests/pending", 12399, 16, 0.12904266473102668, 1208.057988547465, 0, 7268, 948.0, 2589.0, 3145.0, 4202.0, 2.591560529523599, 46.75753533643938, 4.842564100509136], "isController": false}, {"data": ["ATT.2 GET /attendances/me/history", 52329, 70, 0.13376903820061534, 1024.957728983924, 0, 8072, 1017.0, 2639.0, 3189.9500000000007, 4279.980000000003, 10.953413090552107, 6.9201557860657905, 7.221291319416463], "isController": false}, {"data": ["SETUP.1 POST /auth/login (1 lan/VU)", 1278, 1, 0.0782472613458529, 1020.2566510172129, 39, 4284, 1009.0, 1966.4000000000005, 2324.4999999999995, 3114.3100000000004, 0.35378807927953465, 0.8346722508479287, 0.0924353649007068], "isController": false}]}, function(index, item){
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
    createTable($("#errorsTable"), {"supportsControllersDiscrimination": false, "titles": ["Type of error", "Number of errors", "% in errors", "% in all samples"], "items": [{"data": ["Non HTTP response code: java.net.SocketException/Non HTTP response message: Connection reset", 6, 0.5752636625119847, 0.0014235010533907794], "isController": false}, {"data": ["400", 244, 23.39405560882071, 0.0578890428378917], "isController": false}, {"data": ["401", 240, 23.010546500479386, 0.05694004213563118], "isController": false}, {"data": ["Non HTTP response code: org.apache.http.NoHttpResponseException/Non HTTP response message: 136.85.82.55:80 failed to respond", 553, 53.02013422818792, 0.13119934708751685], "isController": false}]}, function(index, item){
        switch(index){
            case 2:
            case 3:
                item = item.toFixed(2) + '%';
                break;
        }
        return item;
    }, [[1, 1]]);

        // Create top5 errors by sampler
    createTable($("#top5ErrorsBySamplerTable"), {"supportsControllersDiscrimination": false, "overall": {"data": ["Total", 421496, 1043, "Non HTTP response code: org.apache.http.NoHttpResponseException/Non HTTP response message: 136.85.82.55:80 failed to respond", 553, "400", 244, "401", 240, "Non HTTP response code: java.net.SocketException/Non HTTP response message: Connection reset", 6, "", ""], "isController": false}, "titles": ["Sample", "#Samples", "#Errors", "Error", "#Errors", "Error", "#Errors", "Error", "#Errors", "Error", "#Errors", "Error", "#Errors"], "items": [{"data": ["SEARCH.1 GET /employees/search", 41791, 244, "401", 194, "Non HTTP response code: org.apache.http.NoHttpResponseException/Non HTTP response message: 136.85.82.55:80 failed to respond", 50, "", "", "", "", "", ""], "isController": false}, {"data": ["PAY.1 GET /payrolls/me", 52438, 66, "Non HTTP response code: org.apache.http.NoHttpResponseException/Non HTTP response message: 136.85.82.55:80 failed to respond", 63, "Non HTTP response code: java.net.SocketException/Non HTTP response message: Connection reset", 3, "", "", "", "", "", ""], "isController": false}, {"data": ["PAY.2 GET /employees/me", 52353, 71, "Non HTTP response code: org.apache.http.NoHttpResponseException/Non HTTP response message: 136.85.82.55:80 failed to respond", 69, "Non HTTP response code: java.net.SocketException/Non HTTP response message: Connection reset", 2, "", "", "", "", "", ""], "isController": false}, {"data": ["REPORT.3 GET /employees/stats", 7142, 16, "Non HTTP response code: org.apache.http.NoHttpResponseException/Non HTTP response message: 136.85.82.55:80 failed to respond", 16, "", "", "", "", "", "", "", ""], "isController": false}, {"data": ["LSUB.1 POST /leave-requests", 58363, 79, "Non HTTP response code: org.apache.http.NoHttpResponseException/Non HTTP response message: 136.85.82.55:80 failed to respond", 79, "", "", "", "", "", "", "", ""], "isController": false}, {"data": ["REPORT.1 GET /payrolls/month/{m}/year/{y}", 7170, 5, "Non HTTP response code: org.apache.http.NoHttpResponseException/Non HTTP response message: 136.85.82.55:80 failed to respond", 5, "", "", "", "", "", "", "", ""], "isController": false}, {"data": ["ATT.1 GET /attendances/me/today", 52422, 74, "Non HTTP response code: org.apache.http.NoHttpResponseException/Non HTTP response message: 136.85.82.55:80 failed to respond", 74, "", "", "", "", "", "", "", ""], "isController": false}, {"data": ["LOGIN.2 GET /employees/me", 32119, 82, "401", 46, "Non HTTP response code: org.apache.http.NoHttpResponseException/Non HTTP response message: 136.85.82.55:80 failed to respond", 36, "", "", "", "", "", ""], "isController": false}, {"data": ["LOGIN.1 POST /auth/login", 32174, 46, "Non HTTP response code: org.apache.http.NoHttpResponseException/Non HTTP response message: 136.85.82.55:80 failed to respond", 46, "", "", "", "", "", "", "", ""], "isController": false}, {"data": ["REPORT.2 GET /attendances/stats", 7159, 6, "Non HTTP response code: org.apache.http.NoHttpResponseException/Non HTTP response message: 136.85.82.55:80 failed to respond", 6, "", "", "", "", "", "", "", ""], "isController": false}, {"data": ["LAPP.2 PUT /leave-requests/{id}/approve", 12359, 267, "400", 244, "Non HTTP response code: org.apache.http.NoHttpResponseException/Non HTTP response message: 136.85.82.55:80 failed to respond", 23, "", "", "", "", "", ""], "isController": false}, {"data": ["LAPP.1 GET /leave-requests/pending", 12399, 16, "Non HTTP response code: org.apache.http.NoHttpResponseException/Non HTTP response message: 136.85.82.55:80 failed to respond", 16, "", "", "", "", "", "", "", ""], "isController": false}, {"data": ["ATT.2 GET /attendances/me/history", 52329, 70, "Non HTTP response code: org.apache.http.NoHttpResponseException/Non HTTP response message: 136.85.82.55:80 failed to respond", 69, "Non HTTP response code: java.net.SocketException/Non HTTP response message: Connection reset", 1, "", "", "", "", "", ""], "isController": false}, {"data": ["SETUP.1 POST /auth/login (1 lan/VU)", 1278, 1, "Non HTTP response code: org.apache.http.NoHttpResponseException/Non HTTP response message: 136.85.82.55:80 failed to respond", 1, "", "", "", "", "", "", "", ""], "isController": false}]}, function(index, item){
        return item;
    }, [[0, 0]], 0);

});
